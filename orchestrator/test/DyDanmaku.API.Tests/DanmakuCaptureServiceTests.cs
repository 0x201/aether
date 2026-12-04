using System.Net;
using Aether.Shared.Interceptors;
using DyDanmaku.API.Application.Interfaces;
using DyDanmaku.API.Application.Services;
using DyDanmaku.Infrastructure;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Moq;

namespace DyDanmaku.API.Tests;

[TestClass]
public class DanmakuCaptureServiceTests(TestContext testContext)
{
    [TestMethod]
    public async Task PrepareAsync_MissingRoom_FetchesAndPersistsRoomMetadata()
    {
        const string endpoint = "https://douyu.test/room?rid=";
        using var httpClient = CreateHttpClient((request, _) =>
        {
            Assert.AreEqual(HttpMethod.Get, request.Method);
            Assert.AreEqual($"{endpoint}123", request.RequestUri?.AbsoluteUri);
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = JsonContent.Create(new
                {
                    error = 0,
                    data = new { anchorInfo = new { nickname = "Test room" } }
                })
            });
        });

        var httpClientFactory = new Mock<IHttpClientFactory>(MockBehavior.Strict);
        httpClientFactory.Setup(factory => factory.CreateClient(It.IsAny<string>())).Returns(httpClient);
        await using var services = CreateServices(endpoint, httpClientFactory.Object);
        await using var scope = services.CreateAsyncScope();

        await scope.ServiceProvider.GetRequiredService<IDanmakuCaptureService>()
            .PrepareAsync(123, testContext.CancellationToken);

        Assert.AreEqual(TimeSpan.FromSeconds(10), httpClient.Timeout);
        httpClientFactory.Verify(factory => factory.CreateClient(string.Empty), Times.Once);
        var rooms = await scope.ServiceProvider.GetRequiredService<DyDanmakuDbContext>()
            .Rooms.AsNoTracking().ToListAsync(testContext.CancellationToken);
        Assert.AreEqual("Test room", rooms.Single().RoomName);
        Assert.AreEqual(123, rooms.Single().RoomId);
    }

    [TestMethod]
    public async Task PrepareAsync_RoomApiRejectsRequest_PropagatesExistingFailure()
    {
        using var httpClient = CreateHttpClient((_, _) =>
            Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = JsonContent.Create(new { error = 9, msg = "room unavailable" })
            }));
        var httpClientFactory = new Mock<IHttpClientFactory>(MockBehavior.Strict);
        httpClientFactory.Setup(factory => factory.CreateClient(It.IsAny<string>())).Returns(httpClient);
        await using var services = CreateServices("https://douyu.test/room?rid=", httpClientFactory.Object);
        await using var scope = services.CreateAsyncScope();

        var exception = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            scope.ServiceProvider.GetRequiredService<IDanmakuCaptureService>()
                .PrepareAsync(123, testContext.CancellationToken));

        Assert.AreEqual("Failed to retrieve room 123: room unavailable", exception.Message);
        var roomCount = await scope.ServiceProvider.GetRequiredService<DyDanmakuDbContext>()
            .Rooms.CountAsync(testContext.CancellationToken);
        Assert.AreEqual(0, roomCount);
    }

    private static HttpClient CreateHttpClient(
        Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> send) =>
        new(new StubHttpMessageHandler(send));

    private static ServiceProvider CreateServices(string endpoint, IHttpClientFactory httpClientFactory)
    {
        var databaseName = Guid.NewGuid().ToString("N");
        var databaseRoot = new InMemoryDatabaseRoot();
        var audit = new AuditableEntityInterceptor(new HttpContextAccessor());
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Douyu:Apis:RoomUserInfoEndpoint"] = endpoint
            })
            .Build();

        return new ServiceCollection()
            .AddLogging()
            .AddSingleton<IConfiguration>(configuration)
            .AddSingleton<IHttpClientFactory>(httpClientFactory)
            .AddSingleton<TimeProvider>(TimeProvider.System)
            .AddDbContext<DyDanmakuDbContext>(options => options
                .UseInMemoryDatabase(databaseName, databaseRoot)
                .AddInterceptors(audit))
            .AddTransient<DyDanmakuClient>()
            .AddScoped<IDanmakuCaptureService, DanmakuCaptureService>()
            .BuildServiceProvider(new ServiceProviderOptions { ValidateScopes = true, ValidateOnBuild = true });
    }

    private sealed class StubHttpMessageHandler(
        Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> send) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request, CancellationToken cancellationToken) =>
            send(request, cancellationToken);
    }
}
