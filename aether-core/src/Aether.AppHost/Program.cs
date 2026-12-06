using Microsoft.Extensions.Configuration;
using Aether.AppHost.Extensions;

var builder = DistributedApplication.CreateBuilder(args);

builder.AddDockerComposeEnvironment("env");

var dataMountPath = builder.Configuration.GetSection("Docker:DataMountPath").Get<string>() ?? @"/dockerdata";
var redisDataPath = Path.Combine(dataMountPath, "redis");
var postgresDataPath = Path.Combine(dataMountPath, "postgres");
var rabbitmqDataPath = Path.Combine(dataMountPath, "rabbitmq");
var keycloakDataPath = Path.Combine(dataMountPath, "keycloak");

var redis = builder.AddRedis("redis", port: 6379)
    .WithDataBindMount(redisDataPath)
    .WithLifetime(ContainerLifetime.Persistent)
    .WithContainerName("redis");

var rabbitmq = builder.AddRabbitMQ("eventbus", port: 5672)
    .WithDataBindMount(rabbitmqDataPath)
    .WithLifetime(ContainerLifetime.Persistent)
    .WithManagementPlugin(port: 15672)
    .WithContainerName("eventbus");

var postgres = builder.AddPostgres("postgres", port: 5432)
    //.WithDataBindMount(postgresDataPath)
    .WithBindMount(Path.GetFullPath(postgresDataPath), "/var/lib/postgresql")
    .WithImageTag("latest")
    .WithLifetime(ContainerLifetime.Persistent)
    .WithContainerName("postgres");

var keycloak = builder.AddKeycloak("keycloak", port: 8080)
    .WithDataBindMount(keycloakDataPath)
    .WithLifetime(ContainerLifetime.Persistent)
    .WithRealmImport("./realm.json")
    .WithContainerName("keycloak")
    .WithOtlpExporter();

var bookstoredb = postgres.AddDatabase("bookstoredb");
var orderingdb = postgres.AddDatabase("orderingdb");
var dydanmakudb = postgres.AddDatabase("dydanmakudb");

var launchProfileName = ShouldUseHttpForEndpoints() ? "http" : "https";

var orderingApi = builder.AddDotnetProject("orderingapi", "../Ordering.API/Ordering.API.csproj")
    .WithReference(rabbitmq).WaitFor(rabbitmq)
    .WithReference(orderingdb).WaitFor(orderingdb)
    .WithPostgresSchema(orderingdb, "ordering")
    .WithHttpHealthCheck("/health")
    .WithReference(keycloak).WaitFor(keycloak);

var dydanmakuApi = builder.AddDotnetProject("dydanmakuapi", "../DyDanmaku.API/DyDanmaku.API.csproj")
    .WithReference(dydanmakudb).WaitFor(dydanmakudb)
    .WithPostgresSchema(dydanmakudb, "dydanmaku")
    .WithReference(redis).WaitFor(redis)
    .WithReference(rabbitmq).WaitFor(rabbitmq)
    .WithHttpHealthCheck("/health");

builder.AddDotnetProject("orderprocessor", "../OrderProcessor/OrderProcessor.csproj")
    .WithReference(redis)
    .WithReference(rabbitmq).WaitFor(rabbitmq)
    .WithReference(orderingdb)
    .WaitFor(orderingApi);

var webApp = builder.AddDotnetProject("webapp", "../Aether.Ordering.WebApp/Aether.Ordering.WebApp.csproj")
    .WithExternalHttpEndpoints()
    .WithReference(orderingApi)
    .WithReference(rabbitmq).WaitFor(rabbitmq);

var digitalExperienceApi = builder.AddJavaScriptApp("digital-experience-api", @"../../../digital-experience-api", "start")
    .WithPnpm()
    .WithHttpEndpoint(port: 3011, env: "PORT")
    .WithExternalHttpEndpoints()
    .WithReference(redis).WaitFor(redis)
    .WithReference(rabbitmq).WaitFor(rabbitmq)
    .WithReference(keycloak).WaitFor(keycloak)
    .WithReference(bookstoredb).WaitFor(bookstoredb);

var digitalExperienceApiHttpEndpoint = digitalExperienceApi.GetEndpoint("http");
digitalExperienceApi.WithUrl($"{digitalExperienceApiHttpEndpoint}/scalar", "Aether Commerce API Scalar Reference");

builder.AddJavaScriptApp("digital-experience-platform", @"../../../digital-experience-platform", "start")
    .WithPnpm()
    .WithHttpEndpoint(port: 3012, env: "PORT")
    .WithExternalHttpEndpoints()
    .WithReference(digitalExperienceApi)
    .WithReference(keycloak).WaitFor(keycloak);

var socialAnalyticsHub = builder
    .AddPythonApp(
        name: "social-analytics-hub",
        appDirectory: @"../../../social-analytics-hub/src",
        scriptPath: "app.py")
    .WithUv()
    .WithHttpEndpoint(port: 8000, env: "PORT")
    .WithExternalHttpEndpoints()
    .WithReference(redis).WaitFor(redis)
    .WithReference(rabbitmq).WaitFor(rabbitmq)
    .WithReference(dydanmakudb).WaitFor(dydanmakudb);

socialAnalyticsHub.WithUrl($"{socialAnalyticsHub.GetEndpoint("http")}/scalar", "Social Analytics Hub API Docs");

builder.AddJavaScriptApp("social-dashboard", @"../../../social-dashboard")
    .WithPnpm()
    .WithHttpEndpoint(port: 3015, env: "PORT")
    .WithReference(dydanmakuApi)
    .WithExternalHttpEndpoints();

webApp.WithEnvironment("CallBackUrl", webApp.GetEndpoint("https"));

builder.Build().Run();

static bool ShouldUseHttpForEndpoints()
{
    const string EnvVarName = "Aether_USE_HTTP_ENDPOINTS";
    var envValue = Environment.GetEnvironmentVariable(EnvVarName);

    // Attempt to parse the environment variable value; return true if it's exactly "1".
    return int.TryParse(envValue, out var result) && result == 1;
}
