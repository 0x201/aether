using System.Net;
using System.Text.Json;
using Aether.Shared.Commands;
using Aether.Shared.Models;
using DyDanmaku.API.Application.Commands;
using DyDanmaku.API.Application.Enums;
using DyDanmaku.API.Application.Interfaces;
using DyDanmaku.API.Application.Queries;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Moq;

namespace DyDanmaku.API.Tests;


[TestClass]
public class CaptureJobRetryApiTests(TestContext testContext)
{
    [TestMethod]
    [DataRow(1, CaptureJobRetryResult.Started, HttpStatusCode.OK)]
    [DataRow(2, CaptureJobRetryResult.Started, HttpStatusCode.OK)]
    [DataRow(1, CaptureJobRetryResult.NotFound, HttpStatusCode.NotFound)]
    [DataRow(1, CaptureJobRetryResult.NotFailed, HttpStatusCode.Conflict)]
    [DataRow(1, CaptureJobRetryResult.RoomBusy, HttpStatusCode.Conflict)]
    // 0 references
    public async Task RetryCaptureAsync_ManagerOutcome_ReturnsDocumentedHttpStatus(
        int version, CaptureJobRetryResult outcome, HttpStatusCode expectedStatus)
    {
        var manager = new Mock<ICaptureJobManager>(MockBehavior.Strict);
        manager.Setup(m => m.RetryAsync(11, It.IsAny<CancellationToken>())).ReturnsAsync(outcome);
        await using var app = CreateApp(manager.Object);
        await app.StartAsync(testContext.CancellationToken);
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        using var response = await client.PostAsync($"/v{version}/danmakus/capture/jobs/11/retry",
            null, testContext.CancellationToken);

        Assert.AreEqual(expectedStatus, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync(testContext.CancellationToken));
        if (expectedStatus == HttpStatusCode.OK)
        {
            Assert.AreEqual("Capture retry started", json.RootElement.GetProperty("message").GetString());
        }
        else
        {
            Assert.AreEqual("application/problem+json", response.Content.Headers.ContentType?.MediaType);
            Assert.AreEqual((int)expectedStatus, json.RootElement.GetProperty("status").GetInt32());
        }
        manager.Verify(m => m.RetryAsync(11, It.Is<CancellationToken>(token => token.CanBeCanceled)), Times.Once);
        manager.VerifyNoOtherCalls();
    }

    [TestMethod]
    [DataRow(0)]
    [DataRow(-1)]
    // 0 references
    public async Task RetryCaptureAsync_InvalidJobId_ReturnsBadRequestWithoutCallingManager(int jobId)
    {
        var manager = new Mock<ICaptureJobManager>(MockBehavior.Strict);
        await using var app = CreateApp(manager.Object);
        await app.StartAsync(testContext.CancellationToken);
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        using var response = await client.PostAsync($"/v1/danmakus/capture/jobs/{jobId}/retry",
            null, testContext.CancellationToken);

        Assert.AreEqual(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>(testContext.CancellationToken);
        Assert.IsNotNull(problem);
        Assert.AreEqual(400, problem.Status);
        Assert.AreEqual("Invalid capture job ID", problem.Detail);
        manager.VerifyNoOtherCalls();
    }

    [TestMethod]
    // 0 references
    public async Task RetryCaptureAsync_ExecutionFails_ReturnsProblemWithoutExceptionDetails()
    {
        var manager = new Mock<ICaptureJobManager>(MockBehavior.Strict);
        manager.Setup(m => m.RetryAsync(11, It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("private-detail"));
        await using var app = CreateApp(manager.Object);
        await app.StartAsync(testContext.CancellationToken);
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        using var response = await client.PostAsync("/v1/danmakus/capture/jobs/11/retry", null, testContext.CancellationToken);

        Assert.AreEqual(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.AreEqual("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var body = await response.Content.ReadAsStringAsync(testContext.CancellationToken);
        Assert.IsFalse(body.Contains("private-detail", StringComparison.Ordinal));
        using var json = JsonDocument.Parse(body);
        Assert.AreEqual(500, json.RootElement.GetProperty("status").GetInt32());
    }

    [TestMethod]
    // 0 references
    public async Task RetryCaptureAsync_OpenApi_DescribesActionAndAllResponseStatuses()
    {
        await using var app = CreateApp(Mock.Of<ICaptureJobManager>(MockBehavior.Strict));
        await app.StartAsync(testContext.CancellationToken);
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        using var response = await client.GetAsync("/openapi/v1.json", testContext.CancellationToken);

        Assert.AreEqual(HttpStatusCode.OK, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync(testContext.CancellationToken));
        var operation = json.RootElement.GetProperty("paths")
            .GetProperty("/v{version}/danmakus/capture/jobs/{jobId}/retry").GetProperty("post");
        Assert.AreEqual("Manually retry a failed capture job", operation.GetProperty("summary").GetString());
        var responses = operation.GetProperty("responses");
        CollectionAssert.AreEquivalent(new[] { "200", "400", "404", "409", "500" },
            responses.EnumerateObject().Select(property => property.Name).ToArray());
        Assert.IsTrue(responses.GetProperty("409").GetProperty("content")
            .TryGetProperty("application/problem+json", out _));
        Assert.IsFalse(operation.TryGetProperty("requestBody", out _));
    }

    // 4 references
    private static WebApplication CreateApp(ICaptureJobManager manager)
    {
        var builder = WebApplication.CreateBuilder(new WebApplicationOptions
        {
            EnvironmentName = Environments.Production
        });
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        builder.Logging.ClearProviders();
        builder.Services.AddProblemDetails();
        builder.Services.AddOpenApi();
        builder.Services.AddApiVersioning();
        builder.Services.AddSingleton(manager);
        builder.Services.AddSingleton(Mock.Of<IDanmakuQueries>(MockBehavior.Strict));
        builder.Services.AddTransient<ICommandHandler<RetryCaptureJobCommand, Result>, RetryCaptureJobHandler>();
        var app = builder.Build();
        app.UseExceptionHandler();
        app.MapDanmakuApi();
        app.MapOpenApi();
        return app;
    }
}
