using Microsoft.Extensions.Configuration;
using Aether.AppHost.Extensions;
using Aspire.Hosting.Docker.Resources.ServiceNodes;

var builder = DistributedApplication.CreateBuilder(args);

builder.AddDockerComposeEnvironment("env");

var dataMountPath = builder.Configuration.GetSection("Docker:DataMountPath").Get<string>() ?? @"/dockerdata";
var redisDataPath = Path.Combine(dataMountPath, "redis");
var postgresDataPath = Path.Combine(dataMountPath, "postgres");
var rabbitmqDataPath = Path.Combine(dataMountPath, "rabbitmq");
var keycloakDataPath = Path.Combine(dataMountPath, "keycloak");
var bookstoreApiClientSecret = builder.AddParameter("bookstore-api-client-secret", secret: true);

#pragma warning disable ASPIRECERTIFICATES001 // Type is for evaluation purposes only and is subject to change or removal in future updates. Suppress this diagnostic to proceed.
var redis = builder.AddRedis("redis", port: 6379)
    .WithoutHttpsCertificate()
    .WithDataBindMount(redisDataPath)
    .WithLifetime(ContainerLifetime.Persistent)
    .WithContainerName("redis");
#pragma warning restore ASPIRECERTIFICATES001 // Type is for evaluation purposes only and is subject to change or removal in future updates. Suppress this diagnostic to proceed.

var rabbitmq = builder.AddRabbitMQ("eventbus", port: 5672)
    .WithDataBindMount(rabbitmqDataPath)
    .WithLifetime(ContainerLifetime.Persistent)
    .WithManagementPlugin(port: 15672)
    .WithContainerName("eventbus");

var postgres = builder.AddPostgres("postgres", port: 5432)
    //.WithDataBindMount(postgresDataPath)
    .WithBindMount(Path.GetFullPath(postgresDataPath), "/var/lib/postgresql")
    .WithImageTag("18.6")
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
var pulsedb = postgres.AddDatabase("pulsedb");

var launchProfileName = ShouldUseHttpForEndpoints() ? "http" : "https";

var orderingApi = builder.AddDotnetProject("orderingapi", "../Aether.Ordering.API/Aether.Ordering.API.csproj")
    .WithReference(rabbitmq).WaitFor(rabbitmq)
    .WithReference(orderingdb).WaitFor(orderingdb)
    .WithPostgresSchema(orderingdb, "ordering")
    .WithHttpHealthCheck("/health")
    .WithReference(keycloak).WaitFor(keycloak);

var pulseApi = builder.AddDotnetProject("pulseapi", "../Aether.Pulse.API/Aether.Pulse.API.csproj")
    .WithReference(pulsedb).WaitFor(pulsedb)
    .WithPostgresSchema(pulsedb, "dydanmaku")
    .WithReference(redis).WaitFor(redis)
    .WithReference(rabbitmq).WaitFor(rabbitmq)
    .WithHttpHealthCheck("/health");

builder.AddDotnetProject("orderprocessor", "../Aether.Ordering.Worker/Aether.Ordering.Worker.csproj")
    .WithReference(redis)
    .WithReference(rabbitmq).WaitFor(rabbitmq)
    .WithReference(orderingdb)
    .WaitFor(orderingApi);

var webApp = builder.AddDotnetProject("webapp", "../Aether.Ordering.WebApp/Aether.Ordering.WebApp.csproj")
    .WithExternalHttpEndpoints()
    .WithReference(orderingApi)
    .WithReference(rabbitmq).WaitFor(rabbitmq);

var aetherCommerceApi = builder.AddJavaScriptApp("aether-commerce-api", @"../../../aether-commerce-api", "start")
    .WithPnpm()
    .WithHttpEndpoint(port: 3011, env: "PORT")
    .WithExternalHttpEndpoints()
    .WithReference(redis).WaitFor(redis)
    .WithReference(rabbitmq).WaitFor(rabbitmq)
    .WithReference(keycloak).WaitFor(keycloak)
    .WithReference(bookstoredb).WaitFor(bookstoredb)
    .WithEnvironment("KEYCLOAK_CLIENT_ID", "bookstorapi")
    .WithEnvironment("KEYCLOAK_CLIENT_SECRET", bookstoreApiClientSecret);

var aetherCommerceApiHttpEndpoint = aetherCommerceApi.GetEndpoint("http");
aetherCommerceApi.WithUrl($"{aetherCommerceApiHttpEndpoint}/scalar", "Aether Commerce API Scalar Reference");

builder.AddJavaScriptApp("aether-commerce-web", @"../../../aether-commerce-web", "start")
    .WithPnpm()
    .WithHttpEndpoint(port: 3012, env: "PORT")
    .WithExternalHttpEndpoints()
    .WithReference(aetherCommerceApi)
    .WithReference(keycloak).WaitFor(keycloak);

var pulseAnalytics = builder
    .AddPythonApp(
        name: "aether-pulse-analytics",
        appDirectory: @"../../../aether-pulse-analytics",
        scriptPath: "./src/app.py")
    .WithUv()
    .WithHttpEndpoint(port: 8000, env: "PORT")
    .WithExternalHttpEndpoints()
    .WithReference(redis).WaitFor(redis)
    .WithReference(rabbitmq).WaitFor(rabbitmq)
    .WithReference(pulsedb).WaitFor(pulsedb)
    .WithEnvironment("PYTHONPATH", ".");

pulseAnalytics.WithUrl($"{pulseAnalytics.GetEndpoint("http")}/scalar", "Pulse Analytics API Docs");

builder.AddJavaScriptApp("aether-pulse-dashboard", @"../../../aether-pulse-dashboard")
    .WithPnpm()
    .WithHttpEndpoint(port: 3015, env: "PORT")
    .WithReference(pulseApi)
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
