namespace Aether.Pulse.API.Tests;


[TestClass]
public class DanmakuApiTests(TestContext testContext)
{
    [TestMethod]
    [DataRow("count")]
    [DataRow("")]
    [DataRow("rooms")]
    [DataRow("capture/jobs")]
    [DataRow("analysis-data")]
    [DataRow("stats")]
    [DataRow("active-job?roomId=1")]
    // 0 references
    public async Task GetAsync_ValidRequest_ForwardsRequestCancellationAndPreservesResponse(string path)
    {
        var queries = CreateQueries();
        await using var app = CreateApp(queries.Object);
        await app.StartAsync(testContext.CancellationToken);
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        var separator = path.Contains('?') ? '&' : '?';
        using var response = await client.GetAsync(
            $"/v1/danmakus/{path}{separator}page=1&pageSize=10", testContext.CancellationToken);

        Assert.AreEqual(HttpStatusCode.OK, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync(testContext.CancellationToken));
        Assert.AreEqual(200, json.RootElement.GetProperty("status").GetInt32());
        Assert.IsTrue(json.RootElement.TryGetProperty("data", out _));
        Assert.HasCount(1, queries.Invocations);
        Assert.IsTrue(queries.Invocations.Single().Arguments.OfType<CancellationToken>().Single().CanBeCanceled);
    }

    [TestMethod]
    [DataRow("start", HttpStatusCode.OK)]
    [DataRow("stop", HttpStatusCode.OK)]
    [DataRow("delete", HttpStatusCode.NoContent)]
    [DataRow("retry", HttpStatusCode.OK)]
    // 0 references
    public async Task Handle_ValidCommand_ForwardsRequestCancellationAndPreservesResponse(
        string action, HttpStatusCode expectedStatus)
    {
        var start = new Mock<ICommandHandler<StartCaptureJobCommand, Result<RoomDto>>>(MockBehavior.Strict);
        var stop = new Mock<ICommandHandler<StopCaptureJobCommand, bool>>(MockBehavior.Strict);
        var delete = new Mock<ICommandHandler<DeleteDanmakuCommand, bool>>(MockBehavior.Strict);
        var retry = new Mock<ICommandHandler<RetryCaptureJobCommand, Result>>(MockBehavior.Strict);
        start.Setup(m => m.Handle(It.Is<StartCaptureJobCommand>(command => command.RoomId == 1 && command.Duration == 120), It.IsAny<CancellationToken>()))
            .ReturnsAsync(Result<RoomDto>.Success(new RoomDto { RoomId = 1 }, "Capture started"));
        stop.Setup(m => m.Handle(It.Is<StopCaptureJobCommand>(command => command.RoomId == 1), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        delete.Setup(m => m.Handle(It.Is<DeleteDanmakuCommand>(command => command.Id == 1), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        retry.Setup(m => m.Handle(It.Is<RetryCaptureJobCommand>(command => command.JobId == 1), It.IsAny<CancellationToken>()))
            .ReturnsAsync(Result.Success("Capture retry started"));

        await using var app = CreateApp(Mock.Of<IDanmakuQueries>(MockBehavior.Strict), start.Object, stop.Object, delete.Object, retry.Object);
        await app.StartAsync(testContext.CancellationToken);
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        using var response = action switch
        {
            "delete" => await client.DeleteAsync("/v2/danmakus/1", testContext.CancellationToken),
            "retry" => await client.PostAsync("/v2/danmakus/capture/jobs/1/retry", null, testContext.CancellationToken),
            _ => await client.PostAsJsonAsync($"/v2/danmakus/capture/{action}",
                new CaptureRequest { RoomId = 1, Duration = 120 }, testContext.CancellationToken)
        };

        Assert.AreEqual(expectedStatus, response.StatusCode);
        if (action != "delete")
        {
            using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync(testContext.CancellationToken));
            Assert.AreEqual(200, json.RootElement.GetProperty("status").GetInt32());
            var expectedMessage = action switch
            {
                "start" => "Capture started",
                "stop" => "Capture stopped for room 1",
                _ => "Capture retry started"
            };
            Assert.AreEqual(expectedMessage, json.RootElement.GetProperty("message").GetString());
        }

        var invocations = start.Invocations.Concat(stop.Invocations).Concat(delete.Invocations).Concat(retry.Invocations).ToArray();
        Assert.HasCount(1, invocations);
        Assert.IsTrue(invocations.Single().Arguments.OfType<CancellationToken>().Single().CanBeCanceled);
    }

    [TestMethod]
    [DataRow("", true)]
    [DataRow("capture/jobs", true)]
    [DataRow("analysis-data", true)]
    [DataRow("stats", true)]
    [DataRow("", false)]
    [DataRow("capture/jobs", false)]
    [DataRow("analysis-data", false)]
    [DataRow("stats", false)]
    // 0 references
    public async Task GetAsync_TimeRange_RejectsInvertedRangeButAcceptsSameInstant(
        string path, bool inverted)
    {
        var queries = CreateQueries();
        await using var app = CreateApp(queries.Object);
        await app.StartAsync(testContext.CancellationToken);
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        var start = Uri.EscapeDataString(inverted ? "2026-11-30T10:00:01+08:00" : "2026-11-30T10:00:00+08:00");
        using var response = await client.GetAsync(
            $"/v2/danmakus/{path}?page=1&pageSize=10&startTime={start}&endTime=2026-11-30T02:00:00Z",
            testContext.CancellationToken);

        Assert.AreEqual(inverted ? HttpStatusCode.BadRequest : HttpStatusCode.OK, response.StatusCode);
        if (inverted)
        {
            using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync(testContext.CancellationToken));
            Assert.AreEqual(400, json.RootElement.GetProperty("status").GetInt32());
            Assert.AreEqual("Invalid time range", json.RootElement.GetProperty("message").GetString());
            queries.VerifyNoOtherCalls();
        }
        else
        {
            Assert.HasCount(1, queries.Invocations);
        }
    }

    [TestMethod]
    [DataRow("", "page=0&pageSize=0&roomId=0", "Invalid page or page size")]
    [DataRow("", "page=-1&pageSize=10", "Invalid page or page size")]
    [DataRow("", "page=1&pageSize=-1", "Invalid page or page size")]
    [DataRow("", "page=1&pageSize=1&roomId=0", "Invalid time range")]
    [DataRow("capture/jobs", "page=0&pageSize=1&roomId=0", "Invalid page or page size")]
    [DataRow("capture/jobs", "page=1&pageSize=1&roomId=0", "Invalid room ID")]
    [DataRow("rooms", "page=1&pageSize=0&roomId=0", "Invalid page or page size")]
    [DataRow("rooms", "page=1&pageSize=1&roomId=-1", "Invalid room ID")]
    [DataRow("analysis-data", "topN=0&roomId=0", "Invalid page or TopN")]
    [DataRow("stats", "topN=0&roomId=0", "Invalid page or TopN")]
    [DataRow("analysis-data", "topN=1&roomId=0", "Invalid room ID")]
    [DataRow("stats", "topN=1&roomId=0", "Invalid room ID")]
    [DataRow("active-job", "roomId=0", "Invalid room ID")]
    [DataRow("active-job", "roomId=-1", "Invalid room ID")]
    public async Task GetAsync_MultipleInvalidInputs_PreservesFirstValidationError(
        string path, string parameters, string expectedMessage)
    {
        var queries = new Mock<IDanmakuQueries>(MockBehavior.Strict);
        await using var app = CreateApp(queries.Object);
        await app.StartAsync(testContext.CancellationToken);
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        using var response = await client.GetAsync(
            $"/v1/danmakus/{path}?{parameters}&startTime=2026-11-30T03:00:00Z&endTime=2026-11-30T02:00:00Z",
            testContext.CancellationToken);

        Assert.AreEqual(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.AreEqual("application/json", response.Content.Headers.ContentType?.MediaType);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync(testContext.CancellationToken));
        Assert.AreEqual(400, json.RootElement.GetProperty("status").GetInt32());
        Assert.AreEqual(expectedMessage, json.RootElement.GetProperty("message").GetString());
        queries.VerifyNoOtherCalls();
    }

    [TestMethod]
    [DataRow("startTime")]
    [DataRow("endTime")]
    public async Task GetAsync_SingleTimeBound_AcceptsRequest(string bound)
    {
        var queries = CreateQueries();
        await using var app = CreateApp(queries.Object);
        await app.StartAsync(testContext.CancellationToken);
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        using var response = await client.GetAsync(
            $"/v2/danmakus?page=1&pageSize=10&{bound}=2026-11-30T02:00:00Z",
            testContext.CancellationToken);

        Assert.AreEqual(HttpStatusCode.OK, response.StatusCode);
        queries.Verify(q => q.GetPagedList(
            It.Is<DanmakuRequest>(request =>
                request.StartTime.HasValue == (bound == "startTime") &&
                request.EndTime.HasValue == (bound == "endTime")),
            It.IsAny<CancellationToken>()), Times.Once);
        queries.VerifyNoOtherCalls();
    }


    [TestMethod]
    // 0 references
    public async Task GetAsync_ClientCancels_CancelsPendingQuery()
    {
        var started = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var cancelled = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var release = new TaskCompletionSource<Result<DataCount>>(TaskCreationOptions.RunContinuationsAsynchronously);
        var queries = new Mock<IDanmakuQueries>(MockBehavior.Strict);
        queries.Setup(q => q.GetDanmakuCount(It.IsAny<CancellationToken>()))
            .Returns(async (CancellationToken token) =>
            {
                started.TrySetResult();
                try
                {
                    return await release.Task.WaitAsync(token);
                }
                catch (OperationCanceledException) when (token.IsCancellationRequested)
                {
                    cancelled.TrySetResult();
                    throw;
                }
            });
        await using var app = CreateApp(queries.Object);
        await app.StartAsync(testContext.CancellationToken);
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        using var cancellation = CancellationTokenSource.CreateLinkedTokenSource(testContext.CancellationToken);
        var response = client.GetAsync("/v1/danmakus/count", cancellation.Token);
        try
        {
            await started.Task.WaitAsync(TimeSpan.FromSeconds(10), testContext.CancellationToken);
            cancellation.Cancel();
            await Assert.ThrowsAsync<OperationCanceledException>(async () => await response);
            await cancelled.Task.WaitAsync(TimeSpan.FromSeconds(10), testContext.CancellationToken);
        }
        finally
        {
            release.TrySetResult(Result<DataCount>.Success(new DataCount(0, 0, 0)));
        }
    }

    [TestMethod]
    [DataRow("start")]
    [DataRow("stop")]
    [DataRow("delete")]
    [DataRow("retry")]
    public async Task Handle_InvalidCommand_RejectsWithoutCallingHandler(string action)
    {
        await using var app = CreateApp(Mock.Of<IDanmakuQueries>(MockBehavior.Strict));
        await app.StartAsync(testContext.CancellationToken);
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        using var response = action switch
        {
            "delete" => await client.DeleteAsync("/v1/danmakus/0", testContext.CancellationToken),
            "retry" => await client.PostAsync("/v1/danmakus/capture/jobs/0/retry", null, testContext.CancellationToken),
            _ => await client.PostAsJsonAsync($"/v1/danmakus/capture/{action}",
                new CaptureRequest { RoomId = 0, Duration = 120 }, testContext.CancellationToken)
        };

        Assert.AreEqual(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [TestMethod]
    public async Task Handle_ClientCancels_CancelsPendingCommand()
    {
        var started = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var cancelled = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var release = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        var stop = new Mock<ICommandHandler<StopCaptureJobCommand, bool>>(MockBehavior.Strict);
        stop.Setup(handler => handler.Handle(It.IsAny<StopCaptureJobCommand>(), It.IsAny<CancellationToken>()))
            .Returns(async (StopCaptureJobCommand command, CancellationToken token) =>
            {
                started.TrySetResult();
                try
                {
                    return await release.Task.WaitAsync(token);
                }
                catch (OperationCanceledException) when (token.IsCancellationRequested)
                {
                    cancelled.TrySetResult();
                    throw;
                }
            });

        await using var app = CreateApp(Mock.Of<IDanmakuQueries>(MockBehavior.Strict), stop: stop.Object);
        await app.StartAsync(testContext.CancellationToken);
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        using var cancellation = CancellationTokenSource.CreateLinkedTokenSource(testContext.CancellationToken);
        var response = client.PostAsJsonAsync("/v2/danmakus/capture/stop",
        new CaptureStopRequest { RoomId = 1 }, cancellation.Token);
        try
        {
            await started.Task.WaitAsync(TimeSpan.FromSeconds(10), testContext.CancellationToken);
            cancellation.Cancel();
            await Assert.ThrowsAsync<OperationCanceledException>(async () => await response);
            await cancelled.Task.WaitAsync(TimeSpan.FromSeconds(10), testContext.CancellationToken);
        }
        finally
        {
            release.TrySetResult(true);
        }
    }

        public async Task UpdateRoomAsync_ValidRequest_ForwardsCommandAndCancellationToken()
    {
        var updateRoom = new Mock<ICommandHandler<UpdateRoomCommand, Result<RoomDto>>>(MockBehavior.Strict);
        updateRoom.Setup(handler => handler.Handle(
            It.Is<UpdateRoomCommand>(command =>
                command.Id == 7 && command.RoomId == 123 && command.RoomName == "Updated room"),
            It.IsAny<CancellationToken>()))
            .ReturnsAsync(Result<RoomDto>.Success(new RoomDto
            {
                Id = 7,
                RoomId = 123,
                RoomName = "Updated room"
            }));

        await using var app = CreateApp(
            Mock.Of<IDanmakuQueries>(MockBehavior.Strict),
            updateRoom: updateRoom.Object);
        await app.StartAsync(testContext.CancellationToken);
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        using var response = await client.PutAsJsonAsync(
            "/v1/danmakus/rooms/7",
            new UpdateRoomRequest("Updated room", "123"),
            testContext.CancellationToken);

        Assert.AreEqual(HttpStatusCode.OK, response.StatusCode);
        updateRoom.Verify(handler => handler.Handle(
            It.IsAny<UpdateRoomCommand>(),
            It.Is<CancellationToken>(token => token.CanBeCanceled)), Times.Once);
        updateRoom.VerifyNoOtherCalls();
    }

    [TestMethod]
    public async Task DeleteRoomAsync_ValidRequest_ForwardsCommandAndCancellation()
    {
        var deleteRoom = new Mock<ICommandHandler<DeleteRoomCommand, bool>>(MockBehavior.Strict);
        deleteRoom.Setup(handler => handler.Handle(
            It.Is<DeleteRoomCommand>(command => command.Id == 7),
            It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        await using var app = CreateApp(
            Mock.Of<IDanmakuQueries>(MockBehavior.Strict),
            deleteRoom: deleteRoom.Object);
        await app.StartAsync(testContext.CancellationToken);
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        using var response = await client.DeleteAsync("/v1/danmakus/rooms/7", testContext.CancellationToken);

        Assert.AreEqual(HttpStatusCode.NoContent, response.StatusCode);
        deleteRoom.Verify(handler => handler.Handle(
            It.IsAny<DeleteRoomCommand>(),
            It.Is<CancellationToken>(token => token.CanBeCanceled)), Times.Once);
        deleteRoom.VerifyNoOtherCalls();
    }

    [TestMethod]
    [DataRow("0", "123", "Room")]
    [DataRow("7", "0", "Room")]
    [DataRow("7", "not-a-number", "Room")]
    [DataRow("7", "123", " ")]
    public async Task UpdateRoomAsync_InvalidRequest_ReturnsBadRequest(
        string id, string roomId, string roomName
    )
    {
        await using var app = CreateApp(Mock.Of<IDanmakuQueries>(MockBehavior.Strict));
        await app.StartAsync(testContext.CancellationToken);
        using var client = new HttpClient {BaseAddress = new Uri(app.Urls.Single())};
        using var response =await client.PutAsJsonAsync(
            $"/v1/danmakus/rooms/{id}",
            new UpdateRoomRequest(roomName, roomId),
            testContext.CancellationToken
        );

        Assert.AreEqual(HttpStatusCode.BadRequest, response.StatusCode);
    }

    // 2 references
    private static Mock<IDanmakuQueries> CreateQueries()
    {
        var queries = new Mock<IDanmakuQueries>(MockBehavior.Strict);
        queries.Setup(q => q.GetDanmakuCount(It.IsAny<CancellationToken>()))
            .ReturnsAsync(Result<DataCount>.Success(new DataCount(0, 0, 0)));
        queries.Setup(q => q.GetPagedList(It.IsAny<DanmakuRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(PagedListResult<DanmakuWithRoom>.Success([], 0));
        queries.Setup(q => q.GetPagedRooms(It.IsAny<RoomRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(PagedListResult<RoomDto>.Success([], 0));
        queries.Setup(q => q.GetPagedCaptureJobs(It.IsAny<CaptureJobRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(PagedListResult<CaptureJobDto>.Success([], 0));
        queries.Setup(q => q.GetAnalysisData(It.IsAny<DanmakuAnalysisRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(Result<IReadOnlyList<WordFrequency>>.Success([]));
        queries.Setup(q => q.GetDanmakuStats(It.IsAny<DanmakuAnalysisRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(Result<DanmakuStats>.Success(new DanmakuStats()));
        queries.Setup(q => q.GetActiveJob(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(Result<CaptureJobDto>.Success(new CaptureJobDto(1, 1, 120, "Running", "", null, "")));
        return queries;
    }

    // 4 references
    private static WebApplication CreateApp(
        IDanmakuQueries queries,
        ICommandHandler<StartCaptureJobCommand, Result<RoomDto>>? start = null,
        ICommandHandler<StopCaptureJobCommand, bool>? stop = null,
        ICommandHandler<DeleteDanmakuCommand, bool>? delete = null,
        ICommandHandler<RetryCaptureJobCommand, Result>? retry = null,
        ICommandHandler<UpdateRoomCommand, Result<RoomDto>>? updateRoom = null,
        ICommandHandler<DeleteRoomCommand, bool>? deleteRoom = null
        )
    {
        var builder = WebApplication.CreateBuilder(new WebApplicationOptions
        {
            EnvironmentName = Environments.Production
        });
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        builder.Logging.ClearProviders();
        builder.Services.AddProblemDetails();
        builder.Services.AddApiVersioning(options =>
        {
            options.ApiVersionReader = new UrlSegmentApiVersionReader();
        });
        builder.Services.AddSingleton(start ?? Mock.Of<ICommandHandler<StartCaptureJobCommand, Result<RoomDto>>>(MockBehavior.Strict));
        builder.Services.AddSingleton(stop ?? Mock.Of<ICommandHandler<StopCaptureJobCommand, bool>>(MockBehavior.Strict));
        builder.Services.AddSingleton(delete ?? Mock.Of<ICommandHandler<DeleteDanmakuCommand, bool>>(MockBehavior.Strict));
        builder.Services.AddSingleton(retry ?? Mock.Of<ICommandHandler<RetryCaptureJobCommand, Result>>(MockBehavior.Strict));
        builder.Services.AddSingleton(updateRoom ?? Mock.Of<ICommandHandler<UpdateRoomCommand, Result<RoomDto>>>(MockBehavior.Strict));
        builder.Services.AddSingleton(deleteRoom ?? Mock.Of<ICommandHandler<DeleteRoomCommand, bool>>(MockBehavior.Strict));
        builder.Services.AddSingleton(queries);
        var app = builder.Build();
        app.UseExceptionHandler();
        app.MapDanmakuApi();
        return app;
    }
}
