namespace Aether.Pulse.API.Application.Commands;

public sealed class RetryCaptureJobHandler(
    ICaptureJobManager jobManager,
    ILogger<RetryCaptureJobHandler> logger
) : ICommandHandler<RetryCaptureJobCommand, Result>
{
    public async Task<Result> Handle(RetryCaptureJobCommand command, CancellationToken cancellationToken)
    {
        var outcome = await jobManager.RetryAsync(command.JobId, cancellationToken);
        if (outcome != CaptureJobRetryResult.Started)
        {
            logger.ZLogWarning($"Retry rejected for capture job [{command.JobId}]: [{outcome}]");
        }

        return outcome switch
        {
            CaptureJobRetryResult.Started => Result.Success("Capture retry started"),
            CaptureJobRetryResult.NotFound => Result.Failure(HttpStatusCode.NotFound, "Capture job not found"),
            CaptureJobRetryResult.NotFailed => Result.Failure(HttpStatusCode.Conflict, "Only failed capture jobs can be retried"),
            CaptureJobRetryResult.RoomBusy => Result.Failure(HttpStatusCode.Conflict, "A capture is already in progress for this room"),
            _ => throw new InvalidOperationException($"Unexpected capture retry outcome: {outcome}")
        };
    }

}
