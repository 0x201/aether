namespace Aether.Pulse.API.Application.Services;

public class CaptureJobManager(
    IServiceScopeFactory serviceScopeFactory,
    TimeProvider timeProvider,
    ILogger<CaptureJobManager> logger) : BackgroundService, ICaptureJobManager
{
    private readonly Dictionary<int, CaptureExecution> _jobs = [];
    private readonly Channel<Message> _messages =
        Channel.CreateUnbounded<Message>(new UnboundedChannelOptions { SingleReader = true });

    public Task<bool> StartAsync(int roomId, int? duration, CancellationToken cancellationToken = default)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(roomId);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(duration.GetValueOrDefault(3600));
        return SendAsync(new StartRequest(roomId, duration.GetValueOrDefault(3600), cancellationToken), cancellationToken);
    }

    public Task<bool> StopAsync(int roomId, CancellationToken cancellationToken = default)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(roomId);
        return SendAsync(new StopRequest(roomId, cancellationToken), cancellationToken);
    }

    private async Task<bool> SendAsync(Request request, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        await _messages.Writer.WriteAsync(request, cancellationToken);
        return await request.Reply.Task.WaitAsync(cancellationToken);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await RecoverTaskAsync(stoppingToken);
            await foreach (var message in _messages.Reader.ReadAllAsync(stoppingToken))
            {
                if (message is Finished finished)
                {
                    await FinishAsync(finished.Job, finished.Result);
                    continue;
                }

                if (message is Request request)
                {
                    try
                    {
                        request.CancellationToken.ThrowIfCancellationRequested();
                        stoppingToken.ThrowIfCancellationRequested();
                        switch (request)
                        {
                            case StartRequest start:
                                await StartJobAsync(start, stoppingToken);
                                break;
                            case StopRequest stop:
                                await StopJobAsync(stop, stoppingToken);
                                break;
                        }
                    }
                    catch (OperationCanceledException ex)
                    {
                        request.Reply.TrySetCanceled(ex.CancellationToken);
                    }
                    catch (Exception ex)
                    {
                        logger.ZLogError($"Capture job request failed. Exception: {ex}");
                        request.Reply.TrySetException(ex);
                    }
                }
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {}
        catch (Exception ex)
        {
            logger.ZLogError($"Capture job coordinator failed. Exception: {ex}");
            throw;
        }
        finally
        {
            _messages.Writer.TryComplete();
            while (_messages.Reader.TryRead(out var message))
            {
                if (message is Request request)
                {
                    request.Reply.TrySetException(new InvalidOperationException("Capture job coordinator is stopping"));
                }
            }
            
            foreach (var job in _jobs.Values)
            {
                job.CancellationTask ??= job.Cancellation.CancelAsync();
            }

            foreach (var job in _jobs.Values.ToArray())
            {
                try
                {
                    var result = await job.Completion.Task;
                    await FinishAsync(job, result, shuttingDown: true);
                }
                catch (Exception ex)
                {
                    logger.ZLogError($"Failed to finalize capture job [{job.Record.Id}] during shutdown. Exception: {ex}");
                    CompleteReplies(job, ex);
                    _jobs.Remove(job.Record.RoomId);
                    job.Cancellation.Dispose();
                }
            }
        }
    }

    private async Task RecoverTaskAsync(CancellationToken cancellationToken)
    {
        await using var scope = serviceScopeFactory.CreateAsyncScope();
        var repository = scope.ServiceProvider.GetRequiredService<ICaptureJobRepository>();
        var jobs = await repository.GetUnfinishedJobsAsync(cancellationToken);
        var recovered = 0;
        foreach (var job in jobs)
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (job.Status == JobStatus.Stopping.ToString())
            {
                await repository.UpdateJobStatusAsync(job.Id, JobStatus.Cancelled, cancellationToken);
            }
            else if (RemainingDuration(job) <= TimeSpan.Zero)
            {
                await repository.UpdateJobStatusAsync(job.Id, JobStatus.Terminated, cancellationToken,
                    "DeadlineElapsedDuringDowntime");
            }
            else
            {
                Launch(job);
                recovered++;
            }
        }
        logger.ZLogInformation($"Scheduled [{recovered}] capture jobs for recovery from the database");
    }

    private async Task StartJobAsync(StartRequest request, CancellationToken cancellationToken)
    {
        if (_jobs.ContainsKey(request.RoomId))
        {
            request.Reply.TrySetResult(false);
            return;
        }

        await using var scope = serviceScopeFactory.CreateAsyncScope();
        var repository = scope.ServiceProvider.GetRequiredService<ICaptureJobRepository>();
        var record = await repository.CreateJobAsync(request.RoomId, request.Duration, cancellationToken);
        if (record is null)
        {
            request.Reply.TrySetResult(false);
            return;
        }

        Launch(record, request.Reply);
    }

    private void Launch(CaptureJob record, TaskCompletionSource<bool>? startReply = null)
    {
        if (_jobs.ContainsKey(record.RoomId))
        {
            throw new InvalidOperationException($"Multiple unfinished jobs exist for room {record.RoomId}");
        }

        var job = new CaptureExecution(record, startReply);
        _jobs.Add(record.RoomId, job);
        logger.ZLogInformation($"Launching capture job [{record.Id}] for room [{record.RoomId}], deadline [{record.StartTime.AddSeconds(record.Duration)}]");

        // Only the mailbox reader touches the registry; workers publish completion messages.
        _ = Task.Run(() => RunJobAsync(job));
    }

    private TimeSpan RemainingDuration(CaptureJob job)
    {
        return job.StartTime.AddSeconds(job.Duration) - timeProvider.GetUtcNow();
    }

    private async Task RunJobAsync(CaptureExecution job)
    {
        JobResult result;
        var stage = FailureStage.Preparation;
        try
        {
            await using var scope = serviceScopeFactory.CreateAsyncScope();
            try
            {
                var service = scope.ServiceProvider.GetRequiredService<IDanmakuCaptureService>();
                await service.PrepareAsync(job.Record.RoomId, job.Cancellation.Token);
                var remaining = RemainingDuration(job.Record);
                if (remaining <= TimeSpan.Zero)
                {
                    result = new JobResult(JobStatus.Terminated, FailureReason: "DeadlineElapsedDuringPreparation");
                }
                else
                {
                    stage = FailureStage.Capture;
                    job.StartReply?.TrySetResult(true);
                    await service.CaptureAsync(job.Record.RoomId, remaining, job.Cancellation.Token);
                    result = new JobResult(JobStatus.Completed);
                }
            }
            catch (OperationCanceledException ex) when (job.Cancellation.IsCancellationRequested 
                && ex.CancellationToken == job.Cancellation.Token)
            {
                result = new JobResult(JobStatus.Cancelled);
            }
            catch (Exception ex)
            {
                result = CreateFailureResult(job, stage, ex);
            }
            stage = FailureStage.Disposal;
        }
        catch (Exception ex)
        {
            result = CreateFailureResult(job, stage, ex);
        }

        job.Completion.TrySetResult(result);
        _messages.Writer.TryWrite(new Finished(job, result));
    }

    private JobResult CreateFailureResult(CaptureExecution job, FailureStage stage, Exception exception)
    {
        logger.ZLogError($"Capture job [{job.Record.Id}] for room [{job.Record.RoomId}] failed during [{stage}]. Exception: {exception}");
        return new JobResult(JobStatus.Failed, exception, $"{stage}:{exception.GetType().Name}");
    }

    private async Task StopJobAsync(StopRequest request, CancellationToken cancellationToken)
    {
        await using var scope = serviceScopeFactory.CreateAsyncScope();
        var repository = scope.ServiceProvider.GetRequiredService<ICaptureJobRepository>();
        if (!_jobs.TryGetValue(request.RoomId, out var job))
        {
            var orphan = await repository.GetActiveJobByRoomIdAsync(request.RoomId, cancellationToken);
            if (orphan is not null)
            {
                await repository.UpdateJobStatusAsync(orphan.Id, JobStatus.Terminated, cancellationToken,
                    "ExecutionNotRegistered");
            }

            request.Reply.TrySetResult(orphan is not null);
            return;
        }

        if (!job.StopRequested)
        {
            await repository.UpdateJobStatusAsync(job.Record.Id, JobStatus.Stopping, cancellationToken);
            job.StopRequested = true;
            job.CancellationTask = job.Cancellation.CancelAsync();
        }

        // DO NOT await execution here: its Finished message must be processed by this reader.
        job.StopReplies.Add(request.Reply);
    }

    private async Task FinishAsync(CaptureExecution job, JobResult result, bool shuttingDown = false)
    {
        if (job.CancellationTask is not null)
        {
            try
            {
                await job.CancellationTask;
            }
            catch (Exception ex)
            {
                result = CreateFailureResult(job, FailureStage.CancellationCallbacks, ex);
            }
        }

        // Host interruption leaves Running durable; explicit stop intent must never be resumed.
        if (!shuttingDown || job.StopRequested || result.Status != JobStatus.Cancelled)
        {
            await using var scope = serviceScopeFactory.CreateAsyncScope();
            var repository = scope.ServiceProvider.GetRequiredService<ICaptureJobRepository>();
            var status = job.StopRequested && result.Status != JobStatus.Failed ? JobStatus.Cancelled : result.Status;
            await repository.UpdateJobStatusAsync(job.Record.Id, status, failureReason: result.FailureReason);
            logger.ZLogInformation($"Finished capture job [{job.Record.Id}] for room [{job.Record.RoomId}], status [{status}]");
        }
        else
        {
            logger.ZLogInformation($"Interrupted capture job [{job.Record.Id}] during shutdown; retained Running for recovery");
        }

        _jobs.Remove(job.Record.RoomId);
        job.Cancellation.Dispose();
        if (result.Failure is not null)
        {
            CompleteReplies(job, result.Failure);
        }
        else
        {
            if (result.Status == JobStatus.Terminated)
            {
                job.StartReply?.TrySetException(new TimeoutException(
                    $"Capture job {job.Record.Id} expired while preparing to start"
                ));
            }
            else
            {
                job.StartReply?.TrySetCanceled();
            }
            foreach (var reply in job.StopReplies)
            {
                reply.TrySetResult(true);
            }
        }
    }

    private static void CompleteReplies(CaptureExecution job, Exception exception)
    {
        job.StartReply?.TrySetException(exception);
        foreach (var reply in job.StopReplies)
        {
            reply.TrySetException(exception);
        }
    }

    public override void Dispose()
    {
        _messages.Writer.TryComplete();
        base.Dispose();
    }

    public async Task<CaptureJobRetryResult> RetryAsync(int jobId, CancellationToken cancellationToken = default)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(jobId);
        CaptureJob? original;
        await using (var scope = serviceScopeFactory.CreateAsyncScope())
        {
            original = await scope.ServiceProvider.GetRequiredService<ICaptureJobRepository>().GetJobByIdAsync(jobId, cancellationToken);
        }

        if (original is null)
        {
            return CaptureJobRetryResult.NotFound;
        }

        if (original.Status != JobStatus.Failed.ToString())
        {
            return CaptureJobRetryResult.NotFailed;
        }

        // Failed history is immutable; only admission of the new job needs mailbox serialization.
        var started = await StartAsync(original.RoomId, original.Duration, cancellationToken);
        return started ? CaptureJobRetryResult.Started : CaptureJobRetryResult.RoomBusy;
    }

    private abstract record Message;

    private abstract record Request(CancellationToken CancellationToken) : Message
    {
        public TaskCompletionSource<bool> Reply { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
    }

    private sealed record StartRequest(int RoomId, int Duration, CancellationToken Token) : Request(Token);

    private sealed record StopRequest(int RoomId, CancellationToken Token) : Request(Token);

    private sealed record Finished(CaptureExecution Job, JobResult Result) : Message;

    private sealed record JobResult(JobStatus Status, Exception? Failure = null, string? FailureReason = null);

    private enum FailureStage
    {
        Preparation,
        Capture,
        Disposal,
        CancellationCallbacks
    }

    private sealed record CaptureExecution(CaptureJob Record, TaskCompletionSource<bool>? StartReply)
    {
        public CaptureJob Record { get; } = Record;
        public TaskCompletionSource<bool>? StartReply { get; } = StartReply;
        public CancellationTokenSource Cancellation { get; } = new();
        public TaskCompletionSource<JobResult> Completion { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public Task? CancellationTask { get; set; }
        public bool StopRequested { get; set; }
        public List<TaskCompletionSource<bool>> StopReplies { get; } = [];
    }
}