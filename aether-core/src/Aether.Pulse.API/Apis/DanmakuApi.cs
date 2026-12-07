using Aether.SharedKernel.Utils;

internal static class DanmakuApi
{
    internal static RouteGroupBuilder MapDanmakuApi(this IEndpointRouteBuilder app)
    {
        var apiVersionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .HasApiVersion(new ApiVersion(2))
            .Build();

        var api = app.MapGroup("v{version:apiVersion}/danmakus")
            .WithApiVersionSet(apiVersionSet)
            .MapToApiVersion(1)
            .MapToApiVersion(2)
            .WithTags("Danmaku");

        api.MapPost("/capture/start", StartCaptureAsync)
        .WithName("StartCapture")
        .WithDescription("Starts a new danmaku capture session for the specified room")
        .WithSummary("Starts danmaku capture")
        .Produces<Result<RoomDto>>(StatusCodes.Status200OK)
        .Produces<ProblemDetails>(StatusCodes.Status409Conflict, "application/problem+json")
        .Produces<ProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")
        .Produces<ProblemDetails>(StatusCodes.Status500InternalServerError, "application/problem+json");

        api.MapPost("/capture/stop", StopCaptureAsync)
        .WithName("StopCapture")
        .WithDescription("Stops an active danmaku capture session for the specified room")
        .WithSummary("Stops danmaku capture")
        .Produces<Result>(StatusCodes.Status200OK)
        .Produces<ProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")
        .Produces<ProblemDetails>(StatusCodes.Status404NotFound, "application/problem+json")
        .Produces<ProblemDetails>(StatusCodes.Status500InternalServerError, "application/problem+json");

        api.MapPost("/capture/jobs/{jobId:int}/retry", RetryCaptureAsync)
        .WithName("RetryCaptureJob")
        .WithDescription("Retries only a Failed job by starting a new job for its room and full original duration from now. The old record is unchaged. Running or Stopping jobs for that room cause a conflict. Success confirms preparation and acceptance, not a WebSocket connection.")
        .WithSummary("Manually retry a failed capture job")
        .Produces<Result>(StatusCodes.Status200OK)
        .Produces<ProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")
        .Produces<ProblemDetails>(StatusCodes.Status404NotFound, "application/problem+json")
        .Produces<ProblemDetails>(StatusCodes.Status409Conflict, "application/problem+json")
        .Produces<ProblemDetails>(StatusCodes.Status500InternalServerError, "application/problem+json");

        api.MapGet("/count", GetDataCountAsync)
        .WithName("GetDataCount")
        .WithDescription("Returns the count of all data in the database")
        .WithSummary("Get count of data")
        .Produces<Result<DataCount>>(StatusCodes.Status200OK)
        .Produces<ProblemDetails>(StatusCodes.Status500InternalServerError, "application/problem+json");

        api.MapGet("", GetDanmakusAsync)
        .WithName("DanmakuPagedList")
        .WithDescription("Returns a paged list of danmakus")
        .WithSummary("Paged list of danmakus")
        .Produces<PagedListResult<DanmakuWithRoom>>(StatusCodes.Status200OK)
        .Produces<ProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")
        .Produces<ProblemDetails>(StatusCodes.Status500InternalServerError, "application/problem+json");

        api.MapGet("/rooms", GetRoomsAsync)
        .WithName("RoomPagedList")
        .WithDescription("Returns a paged list of rooms")
        .WithSummary("Paged list of rooms")
        .Produces<PagedListResult<RoomDto>>(StatusCodes.Status200OK)
        .Produces<ProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")
        .Produces<ProblemDetails>(StatusCodes.Status500InternalServerError, "application/problem+json");

        api.MapPut("/rooms/{id:int}", UpdateRoomAsync)
        .WithName("UpdateRoom")
        .WithDescription("Updates a room's name and room ID")
        .WithSummary("Update room")
        .Produces<Result<RoomDto>>(StatusCodes.Status200OK)
        .Produces<Result>(StatusCodes.Status400BadRequest)
        .Produces<Result<RoomDto>>(StatusCodes.Status404NotFound)
        .Produces<Result<RoomDto>>(StatusCodes.Status409Conflict)
        .Produces<ProblemDetails>(StatusCodes.Status500InternalServerError, "application/problem+json");

        api.MapDelete("/rooms/{id:int}", DeleteRoomAsync)
        .WithName("DeleteRoom")
        .WithDescription("Delete a room by ID")
        .WithSummary("Delete room")
        .Produces<NoContent>(StatusCodes.Status204NoContent)
        .Produces<Result>(StatusCodes.Status400BadRequest)
        .Produces<Result>(StatusCodes.Status404NotFound)
        .Produces<ProblemDetails>(StatusCodes.Status500InternalServerError, "application/problem+json");

        api.MapGet("/capture/jobs", GetCaptureJobsAsync)
        .WithName("CaptureJobPagedList")
        .WithDescription("Returns a paged list of capture jobs. When both startTime and endTime are supplied, startTime must not be later than endTime.")
        .WithSummary("Paged list of capture jobs")
        .Produces<PagedListResult<CaptureJobDto>>(StatusCodes.Status200OK)
        .Produces<ProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")
        .Produces<ProblemDetails>(StatusCodes.Status500InternalServerError, "application/problem+json");

        api.MapDelete("/{id:int}", DeleteDanmakuAsync)
        .WithName("DeleteDanmaku")
        .WithDescription("Delete a danmaku by ID")
        .WithSummary("Delete danmaku")
        .Produces<NoContent>(StatusCodes.Status204NoContent)
        .Produces<ProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")
        .Produces<ProblemDetails>(StatusCodes.Status500InternalServerError, "application/problem+json");

        api.MapGet("/analysis-data", GetDanmakuAnalysisDataAsync)
        .WithName("DanmakuAnalysisData")
        .WithDescription("Returns danmaku analysis data. When both startTime and endTime are supplied, startTime must not be later than endTime.")
        .WithSummary("Danmaku analysis data")
        .Produces<Result<IReadOnlyList<WordFrequency>>>(StatusCodes.Status200OK)
        .Produces<ProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")
        .Produces<ProblemDetails>(StatusCodes.Status500InternalServerError, "application/problem+json");

        api.MapGet("/stats", GetDanmakuStatsAsync)
        .WithName("DanmakuStats")
        .WithDescription("Returns danmaku stats. When both startTime and endTime are supplied, startTime must not be later than endTime.")
        .WithSummary("Danmaku stats")
        .Produces<Result<DanmakuStats>>(StatusCodes.Status200OK)
        .Produces<ProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")
        .Produces<ProblemDetails>(StatusCodes.Status500InternalServerError, "application/problem+json");

        api.MapGet("/active-job", GetActiveJobAsync)
        .WithName("ActiveJob")
        .WithDescription("Returns active job")
        .WithSummary("Active capture job")
        .Produces<Result<CaptureJobDto>>(StatusCodes.Status200OK)
        .Produces<ProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")
        .Produces<ProblemDetails>(StatusCodes.Status500InternalServerError, "application/problem+json");

        return api;
    }

    static async Task<Results<Ok<Result<RoomDto>>, BadRequest<Result>, Conflict<Result>, ProblemHttpResult>> StartCaptureAsync(
            [FromBody] CaptureRequest request,
            [FromServices] ICommandHandler<StartCaptureJobCommand, Result<RoomDto>> handler,
            CancellationToken cancellationToken)
    {
        if (request.RoomId <= 0 || request.Duration <= 0)
        {
            return TypedResults.BadRequest(Result.Failure(HttpStatusCode.BadRequest, "Invalid room ID or duration"));
        }

        var res = await handler.Handle(new StartCaptureJobCommand(request.RoomId, request.Duration), cancellationToken);

        if (res.Status != HttpStatusCode.OK || res.Data is null)
        {
            return TypedResults.Conflict(Result.Failure(HttpStatusCode.Conflict, "A capture is already in progress for this room"));
        }

        return TypedResults.Ok(res);
    }

    static async Task<Results<Ok<Result>, ProblemHttpResult>> RetryCaptureAsync(
        [FromRoute] int jobId,
        [FromServices] ICommandHandler<RetryCaptureJobCommand, Result> handler,
        CancellationToken cancellationToken
    )
    {
        if (jobId <= 0)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status400BadRequest, detail: "Invalid capture job ID");
        }

        var result = await handler.Handle(new RetryCaptureJobCommand(jobId), cancellationToken);
        return result.Status switch
        {
            HttpStatusCode.OK => TypedResults.Ok(result),
            HttpStatusCode.NotFound or HttpStatusCode.Conflict => TypedResults.Problem(statusCode: (int)result.Status, detail: result.Message),
            _ => throw new InvalidOperationException($"Unexpected capture retry status: {result.Status}.")
        };
    }

    static async Task<Results<Ok<Result>, BadRequest<Result>, NotFound<Result>, ProblemHttpResult>> StopCaptureAsync(
            [FromBody] CaptureStopRequest request,
            [FromServices] ICommandHandler<StopCaptureJobCommand, bool> handler,
            CancellationToken cancellationToken)
    {
        if (ValidateRoomId(request.RoomId) is { } validationError)
        {
            return TypedResults.BadRequest(validationError);
        }

        var success = await handler.Handle(new StopCaptureJobCommand(request.RoomId), cancellationToken);

        if (success)
        {
            return TypedResults.Ok(Result.Success($"Capture stopped for room {request.RoomId}"));
        }
        else
        {
            return TypedResults.NotFound(Result.Failure(HttpStatusCode.NotFound, $"No active capture found for room {request.RoomId}"));
        }
    }

    static async Task<Results<Ok<Result<DataCount>>, ProblemHttpResult>> GetDataCountAsync(
            [AsParameters] DanmakuServices service,
            CancellationToken cancellationToken)
    {
        var res = await service.Queries.GetDanmakuCount(cancellationToken);
        return TypedResults.Ok(res);
    }

    static async Task<Results<Ok<PagedListResult<DanmakuWithRoom>>, BadRequest<Result>, ProblemHttpResult>> GetDanmakusAsync(
            [AsParameters] DanmakuRequest request,
            [AsParameters] DanmakuServices service,
            CancellationToken cancellationToken)
    {
        var validationError = RequestValidation.ValidatePagination(request.Page, request.PageSize)
            ?? RequestValidation.ValidateTimeRange(request.StartTime, request.EndTime)
            ?? ValidateRoomId(request.RoomId);

        if (validationError is not null)
        {
            return TypedResults.BadRequest(validationError);
        }

        var res = await service.Queries.GetPagedList(request, cancellationToken);
        return TypedResults.Ok(res);
    }

    static async Task<Results<Ok<PagedListResult<RoomDto>>, BadRequest<Result>, ProblemHttpResult>> GetRoomsAsync(
            [AsParameters] RoomRequest request,
            [AsParameters] DanmakuServices service,
            CancellationToken cancellationToken)
    {
        var validationError = RequestValidation.ValidatePagination(request.Page, request.PageSize)
            ?? ValidateRoomId(request.RoomId);

        if (validationError is not null)
        {
            return TypedResults.BadRequest(validationError);
        }

        var res = await service.Queries.GetPagedRooms(request, cancellationToken);
        return TypedResults.Ok(res);
    }

    static async Task<Results<Ok<Result<RoomDto>>, BadRequest<Result>, NotFound<Result<RoomDto>>, Conflict<Result<RoomDto>>, ProblemHttpResult>> UpdateRoomAsync(
        [FromRoute] int id,
        [FromBody] UpdateRoomRequest request,
        [FromServices] ICommandHandler<UpdateRoomCommand, Result<RoomDto>> handler,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
        {
            return TypedResults.BadRequest(Result.Failure(HttpStatusCode.BadRequest, "Invalid room ID"));
        }

        if (string.IsNullOrWhiteSpace(request.RoomName)
            || !int.TryParse(request.RoomId, out var roomId)
            || roomId <= 0)
        {
            return TypedResults.BadRequest(Result.Failure(HttpStatusCode.BadRequest, "Invalid room name or room ID"));
        }

        var result = await handler.Handle(
            new UpdateRoomCommand(id, roomId, request.RoomName.Trim()),
            cancellationToken);

        return result.Status switch
        {
            HttpStatusCode.OK => TypedResults.Ok(result),
            HttpStatusCode.NotFound => TypedResults.NotFound(result),
            HttpStatusCode.Conflict => TypedResults.Conflict(result),
            _ => throw new InvalidOperationException($"Unexpected room update status: {result.Status}.")
        };
    }

    static async Task<Results<NoContent, BadRequest<Result>, NotFound<Result>, ProblemHttpResult>> DeleteRoomAsync(
        [FromRoute] int id,
        [FromServices] ICommandHandler<DeleteRoomCommand, bool> handler,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
        {
            return TypedResults.BadRequest(Result.Failure(HttpStatusCode.BadRequest, "Invalid room ID"));
        }

        var success = await handler.Handle(new DeleteRoomCommand(id), cancellationToken);
        return success
            ? TypedResults.NoContent()
            : TypedResults.NotFound(Result.Failure(HttpStatusCode.NotFound, "Room not found"));
    }

    static async Task<Results<Ok<PagedListResult<CaptureJobDto>>, BadRequest<Result>, ProblemHttpResult>> GetCaptureJobsAsync(
            [AsParameters] CaptureJobRequest request,
            [AsParameters] DanmakuServices service,
            CancellationToken cancellationToken)
    {
        var validationError = RequestValidation.ValidatePagination(request.Page, request.PageSize)
            ?? ValidateRoomId(request.RoomId)
            ?? RequestValidation.ValidateTimeRange(request.StartTime, request.EndTime);

        if (validationError is not null)
        {
            return TypedResults.BadRequest(validationError);
        }

        var res = await service.Queries.GetPagedCaptureJobs(request, cancellationToken);
        return TypedResults.Ok(res);
    }


    static async Task<Results<Ok<Result<IReadOnlyList<WordFrequency>>>, BadRequest<Result>, ProblemHttpResult>> GetDanmakuAnalysisDataAsync(
            [AsParameters] DanmakuAnalysisRequest request,
            [AsParameters] DanmakuServices service,
            CancellationToken cancellationToken)
    {
        var validationError = ValidateTopN(request.TopN)
            ?? ValidateRoomId(request.RoomId)
            ?? RequestValidation.ValidateTimeRange(request.StartTime, request.EndTime);

        if (validationError is not null)
        {
            return TypedResults.BadRequest(validationError);
        }

        var res = await service.Queries.GetAnalysisData(request, cancellationToken);
        return TypedResults.Ok(res);
    }


    static async Task<Results<Ok<Result<DanmakuStats>>, BadRequest<Result>, ProblemHttpResult>> GetDanmakuStatsAsync(
            [AsParameters] DanmakuAnalysisRequest request,
            [AsParameters] DanmakuServices service,
            CancellationToken cancellationToken)
    {
        var validationError = ValidateTopN(request.TopN) 
            ?? ValidateRoomId(request.RoomId)
            ?? RequestValidation.ValidateTimeRange(request.StartTime, request.EndTime);

        if (validationError is not null)
        {
            return TypedResults.BadRequest(validationError);
        }

        var res = await service.Queries.GetDanmakuStats(request, cancellationToken);
        return TypedResults.Ok(res);
    }

    static async Task<Results<NoContent, BadRequest<Result>, NotFound<Result>, ProblemHttpResult>> DeleteDanmakuAsync(
            [FromRoute] int id,
            [FromServices] ICommandHandler<DeleteDanmakuCommand, bool> handler,
            CancellationToken cancellationToken)
    {
        if (id <= 0)
        {
            return TypedResults.BadRequest(Result.Failure(HttpStatusCode.BadRequest, "Invalid danmaku ID"));
        }

        var success = await handler.Handle(new DeleteDanmakuCommand(id), cancellationToken);

        if (!success)
        {
            return TypedResults.NotFound(Result.Failure(HttpStatusCode.NotFound, "Danmaku not found"));
        }
        return TypedResults.NoContent();
    }

    static async Task<Results<Ok<Result<CaptureJobDto>>, BadRequest<Result>, NotFound<Result>, ProblemHttpResult>> GetActiveJobAsync(
            [FromQuery] int roomId,
            [AsParameters] DanmakuServices service,
            CancellationToken cancellationToken)
    {
        if (ValidateRoomId(roomId) is { } validationError)
        {
            return TypedResults.BadRequest(validationError);
        }

        var res = await service.Queries.GetActiveJob(roomId, cancellationToken);

        if (res.Status != HttpStatusCode.OK)
        {
            return TypedResults.NotFound(Result.Failure(HttpStatusCode.NotFound, "Room not found"));
        }

        return TypedResults.Ok(res);
    }

    private static Result? ValidateTopN(int? topN)
    {
        return topN.HasValue && topN <= 0
            ? Result.Failure(HttpStatusCode.BadRequest, "Invalid page or TopN")
            : null;
    }

    private static Result? ValidateRoomId(int? roomId)
    {
        return roomId.HasValue && roomId <= 0
            ? Result.Failure(HttpStatusCode.BadRequest, "Invalid room ID")
            : null;
    }
}
