using System.Net;
using System.Text.Json;
using System.Threading.Channels;
using Aether.Shared.Interceptors;
using DyDanmaku.API.Application.Commands;
using DyDanmaku.API.Application.Enums;
using DyDanmaku.API.Application.Interfaces;
using DyDanmaku.API.Application.Models;
using DyDanmaku.API.Application.Queries;
using DyDanmaku.API.Application.Services;
using DyDanmaku.Domain.Entity;
using DyDanmaku.Infrastructure;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using StackExchange.Redis;

namespace DyDanmaku.API.Tests;

[TestClass]
public class CaptureJobManagerTests(TestContext testContext)
{
    private static readonly TimeSpan TestTimeout = TimeSpan.FromSeconds(10);

    [TestMethod]
    public async Task ExecuteAsync_RunningJob_ResumesOriginalRecordWithoutRedis()
    {
        await using var fixture = await Fixture.CreateAsync(testContext, clock =>
            [CreateJob(11, 1, clock.GetUtcNow().AddSeconds(-60), 3600)]);
        var capture = await fixture.NextCaptureAsync();
        await capture.Started.Task.WaitAsync(TestTimeout, testContext.CancellationToken);

        Assert.AreEqual(TimeSpan.FromSeconds(3540), capture.Duration);
        var jobs = await fixture.ReadJobsAsync();
        Assert.HasCount(1, jobs);
        Assert.AreEqual(11, jobs[0].Id);
        Assert.AreEqual(3600, jobs[0].Duration);
        Assert.AreEqual(fixture.Clock.GetUtcNow().AddSeconds(-60), jobs[0].StartTime);
        Assert.IsTrue(await fixture.Manager.StopAsync(1, testContext.CancellationToken));
        Assert.IsEmpty(await fixture.ReadUnfinishedAsync());
    }

    [TestMethod]
    public async Task ExecuteAsync_ExpiredOrStoppingJob_FinalizesWithoutLaunchingCapture()
    {
        await using var fixture = await Fixture.CreateAsync(testContext, clock =>
        [
            CreateJob(11, 1, clock.GetUtcNow().AddSeconds(-120), 60),
            CreateJob(12, 2, clock.GetUtcNow(), 3600, JobStatus.Stopping),
            CreateJob(13, 3, clock.GetUtcNow(), 3600, JobStatus.Completed)

        ]);
        await fixture.WaitForStatusAsync(11, JobStatus.Terminated);
        await fixture.WaitForStatusAsync(12, JobStatus.Cancelled);

        Assert.IsEmpty(fixture.DrainCaptures());
        Assert.IsEmpty(await fixture.ReadUnfinishedAsync());
        var jobs = await fixture.ReadJobsAsync();
        Assert.HasCount(3, jobs);
        Assert.IsNotNull(jobs.Single(j => j.Id == 11).EndTime);
        Assert.IsNotNull(jobs.Single(j => j.Id == 12).EndTime);
        Assert.AreEqual(JobStatus.Completed.ToString(), jobs.Single(j => j.Id == 13).Status);
    }

    [TestMethod]
    public async Task StopAsync_CleanupAndScopeDisposalPending_WaitsWithoutBlockingOtherRooms()
    {
        var releaseCleanup = CreateSignal();
        var releaseDisposal = CreateSignal();
        await using var fixture = await Fixture.CreateAsync(testContext);
        fixture.ConfigureCapture = capture =>
        {
            capture.CleanupGate = releaseCleanup.Task;
            capture.DisposalGate = releaseDisposal.Task;
        };
        try
        {
            Assert.IsTrue(await fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
            var capture = await fixture.NextCaptureAsync();
            await capture.Started.Task.WaitAsync(TestTimeout, testContext.CancellationToken);
            var jobId = (await fixture.ReadJobsAsync()).Single().Id;
            var stopping = fixture.Manager.StopAsync(1, testContext.CancellationToken);
            await fixture.WaitForStatusAsync(jobId, JobStatus.Stopping);
            await capture.CleanupStarted.Task.WaitAsync(TestTimeout, testContext.CancellationToken);

            Assert.IsFalse(stopping.IsCompleted);
            Assert.IsNull((await fixture.ReadJobsAsync()).Single().EndTime);
            fixture.ConfigureCapture = null;
            Assert.IsTrue(await fixture.Manager.StartAsync(2, 3600, testContext.CancellationToken));
            await fixture.NextCaptureAsync();

            releaseCleanup.SetResult();
            await capture.DisposalStarted.Task.WaitAsync(TestTimeout, testContext.CancellationToken);
            Assert.IsFalse(stopping.IsCompleted);
            releaseDisposal.SetResult();
            Assert.IsTrue(await stopping.WaitAsync(TestTimeout, testContext.CancellationToken));

            var stopped = (await fixture.ReadJobsAsync()).Single(j => j.Id == jobId);
            Assert.AreEqual(JobStatus.Cancelled.ToString(), stopped.Status);
            Assert.IsNotNull(stopped.EndTime);
            Assert.IsTrue(capture.Disposed.Task.IsCompleted);
        }
        finally
        {
            releaseCleanup.TrySetResult();
            releaseDisposal.TrySetResult();
        }
    }

    [TestMethod]
    public async Task StartAsync_ConcurrentDuplicate_CreatesAndRunsOnlyOneJob()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        var attempts = Enumerable.Range(0, 20)
            .Select(_ => fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
        var results = await Task.WhenAll(attempts).WaitAsync(TestTimeout, testContext.CancellationToken);
        await fixture.NextCaptureAsync();

        Assert.ContainsSingle(started => started, results);
        Assert.IsEmpty(fixture.DrainCaptures());
        Assert.HasCount(1, await fixture.ReadJobsAsync());
    }

    [TestMethod]
    public async Task RetryAsync_FailedJob_CreatesNewJobWithFullDurationAndPreservesHistory()
    {
        await using var fixture = await Fixture.CreateAsync(testContext, clock =>
        [
            new CaptureJob
            {
                Id = 11,
                RoomId = 1,
                Duration = 120,
                Status = JobStatus.Failed.ToString(),
                StartTime = clock.GetUtcNow().AddDays(-1),
                EndTime = clock.GetUtcNow().AddHours(-23),
                FailureReason = "Capture:IOException"
            }
        ]);
        var original = (await fixture.ReadJobsAsync()).Single();
        fixture.Clock.Advance(TimeSpan.FromSeconds(30));

        Assert.AreEqual(CaptureJobRetryResult.Started,
            await fixture.Manager.RetryAsync(original.Id, testContext.CancellationToken));
        var capture = await fixture.NextCaptureAsync();
        await capture.Started.Task.WaitAsync(TestTimeout, testContext.CancellationToken);
        var jobs = await fixture.ReadJobsAsync();
        Assert.AreEqual(2, jobs.Count);
        var history = jobs.Single(j => j.Id == original.Id);
        Assert.AreEqual(original.Status, history.Status);
        Assert.AreEqual(original.StartTime, history.StartTime);
        Assert.AreEqual(original.EndTime, history.EndTime);
        Assert.AreEqual(original.Duration, history.Duration);
        Assert.AreEqual(original.FailureReason, history.FailureReason);
        var retry = jobs.Single(j => j.Id != original.Id);
        Assert.AreEqual(original.RoomId, retry.RoomId);
        Assert.AreEqual(original.Duration, retry.Duration);
        Assert.AreEqual(TimeSpan.FromSeconds(original.Duration), capture.Duration);
        Assert.AreEqual(fixture.Clock.GetUtcNow(), retry.StartTime);
        Assert.AreEqual(JobStatus.Running.ToString(), retry.Status);
        Assert.IsNull(retry.EndTime);
        Assert.IsNull(retry.FailureReason);
        Assert.IsTrue(await fixture.Manager.StopAsync(1, testContext.CancellationToken));
        Assert.AreEqual(JobStatus.Failed.ToString(),
            (await fixture.ReadJobsAsync()).Single(j => j.Id == original.Id).Status);
    }

    [TestMethod]
    [DataRow(JobStatus.Pending)]
    [DataRow(JobStatus.Running)]
    [DataRow(JobStatus.Stopping)]
    [DataRow(JobStatus.Completed)]
    [DataRow(JobStatus.Cancelled)]
    [DataRow(JobStatus.Terminated)]
    public async Task RetryAsync_JobNotFailed_RejectsWithoutCreatingJob(JobStatus status)
    {
        await using var fixture = await Fixture.CreateAsync(testContext, clock =>
            [CreateJob(11, 1, clock.GetUtcNow(), 120, status)], startManager: false);

        Assert.AreEqual(CaptureJobRetryResult.NotFailed,
            await fixture.Manager.RetryAsync(11, testContext.CancellationToken));
        var job = (await fixture.ReadJobsAsync()).Single();
        Assert.AreEqual(status.ToString(), job.Status);
        Assert.IsEmpty(fixture.DrainCaptures());
    }

    [TestMethod]
    public async Task RetryAsync_JobMissing_ReturnsNotFoundWithoutLaunchingCapture()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        Assert.AreEqual(CaptureJobRetryResult.NotFound,
            await fixture.Manager.RetryAsync(11, testContext.CancellationToken));
        Assert.IsEmpty(await fixture.ReadJobsAsync());
        Assert.IsEmpty(fixture.DrainCaptures());
    }

    [TestMethod]
    [DataRow(false)]
    [DataRow(true)]
    public async Task RetryAsync_RoomRunningOrStopping_RejectsWithoutCreatingJob(bool stopPending)
    {
        var cleanup = CreateSignal();
        await using var fixture = await Fixture.CreateAsync(testContext, clock =>
            [CreateJob(11, 1, clock.GetUtcNow().AddDays(-1), 120, JobStatus.Failed)]);
        fixture.ConfigureCapture = capture => capture.CleanupGate = cleanup.Task;
        try
        {
            Assert.IsTrue(await fixture.Manager.StartAsync(1, 120, testContext.CancellationToken));
            var capture = await fixture.NextCaptureAsync();
            await capture.Started.Task.WaitAsync(TestTimeout, testContext.CancellationToken);
            Task<bool>? stopping = null;
            if (stopPending)
            {
                stopping = fixture.Manager.StopAsync(1, testContext.CancellationToken);
                await capture.CleanupStarted.Task.WaitAsync(TestTimeout, testContext.CancellationToken);
            }

            Assert.AreEqual(CaptureJobRetryResult.RoomBusy,
                await fixture.Manager.RetryAsync(11, testContext.CancellationToken));
            Assert.AreEqual(2, (await fixture.ReadJobsAsync()).Count);
            Assert.IsEmpty(fixture.DrainCaptures());
            cleanup.SetResult();
            Assert.IsTrue(await (stopping ?? fixture.Manager.StopAsync(1, testContext.CancellationToken)));
        }
        finally
        {
            cleanup.TrySetResult();
        }
    }

    [TestMethod]
    public async Task RetryAsync_ConcurrentDuplicate_StartsOnlyOneNewJob()
    {
        await using var fixture = await Fixture.CreateAsync(testContext, clock =>
            [CreateJob(11, 1, clock.GetUtcNow().AddDays(-1), 120, JobStatus.Failed)]);
        var attempts = Enumerable.Range(0, 20)
            .Select(_ => fixture.Manager.RetryAsync(11, testContext.CancellationToken));
        var results = await Task.WhenAll(attempts).WaitAsync(TestTimeout, testContext.CancellationToken);
        await fixture.NextCaptureAsync();

        Assert.AreEqual(1, results.Count(result => result == CaptureJobRetryResult.Started));
        Assert.AreEqual(19, results.Count(result => result == CaptureJobRetryResult.RoomBusy));
        Assert.AreEqual(2, (await fixture.ReadJobsAsync()).Count);
        Assert.IsEmpty(fixture.DrainCaptures());
    }

    [TestMethod]
    public async Task RetryAsync_PreparationFails_ReportsErrorAndPreservesBothFailedRecords()
    {
        await using var fixture = await Fixture.CreateAsync(testContext, clock =>
            [CreateJob(11, 1, clock.GetUtcNow().AddDays(-1), 120, JobStatus.Failed)]);
        fixture.ConfigureCapture = capture => capture.PreparationFailure = new IOException("Retry preparation failed.");
        await Assert.ThrowsAsync<IOException>(() => fixture.Manager.RetryAsync(11, testContext.CancellationToken));

        var jobs = await fixture.ReadJobsAsync();
        Assert.HasCount(2, jobs);
        Assert.AreEqual(JobStatus.Failed.ToString(), jobs.Single(j => j.Id == 11).Status);
        Assert.IsNull(jobs.Single(j => j.Id == 11).FailureReason);
        var retry = jobs.Single(j => j.Id != 11);
        Assert.AreEqual(JobStatus.Failed.ToString(), retry.Status);
        Assert.AreEqual("Preparation:IOException", retry.FailureReason);
        Assert.IsTrue((await fixture.NextCaptureAsync()).Disposed.Task.IsCompleted);
    }

    [TestMethod]
    public async Task RetryAsync_CallerCancelsDuringPreparation_DoesNotCancelAcceptedJob()
    {
        var preparation = CreateSignal();
        await using var fixture = await Fixture.CreateAsync(testContext, clock =>
            [CreateJob(11, 1, clock.GetUtcNow().AddDays(-1), 120, JobStatus.Failed)]);
        fixture.ConfigureCapture = capture => capture.PreparationGate = preparation.Task;
        using var requestCts = CancellationTokenSource.CreateLinkedTokenSource(testContext.CancellationToken);
        try
        {
            var retrying = fixture.Manager.RetryAsync(11, requestCts.Token);
            var capture = await fixture.NextCaptureAsync();
            await requestCts.CancelAsync();
            await Assert.ThrowsAsync<OperationCanceledException>(() => retrying);
            preparation.SetResult();
            await capture.Started.Task.WaitAsync(TestTimeout, testContext.CancellationToken);

            Assert.IsFalse(capture.CancellationToken.IsCancellationRequested);
            Assert.IsTrue(await fixture.Manager.StopAsync(1, testContext.CancellationToken));
            Assert.AreEqual(2, (await fixture.ReadJobsAsync()).Count);
        }
        finally
        {
            preparation.TrySetResult();
        }
    }

    [TestMethod]
    public async Task RetryAsync_SourceReadFails_PropagatesDatabaseError()
    {
        var repository = new Mock<ICaptureJobRepository>(MockBehavior.Strict);
        repository.Setup(r => r.GetJobByIdAsync(11, testContext.CancellationToken))
            .ThrowsAsync(new IOException("Database unavailable."));
        await using var services = new ServiceCollection()
            .AddScoped(_ => repository.Object)
            .BuildServiceProvider();
        using var manager = new CaptureJobManager(services.GetRequiredService<IServiceScopeFactory>(),
            TimeProvider.System, NullLogger<CaptureJobManager>.Instance);

        await Assert.ThrowsAsync<IOException>(() => manager.RetryAsync(11, testContext.CancellationToken));
        repository.Verify(r => r.GetJobByIdAsync(11, testContext.CancellationToken), Times.Once);
        repository.VerifyNoOtherCalls();
    }

    [TestMethod]
    public async Task StartAsync_ImmediateCompletion_CanRestartWithoutStaleRegistration()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        fixture.ConfigureCapture = capture => capture.Finish.TrySetResult();
        for (var attempt = 0; attempt < 2; attempt++)
        {
            Assert.IsTrue(await fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
            var job = (await fixture.ReadJobsAsync()).MaxBy(j => j.Id)!;
            await fixture.WaitForStatusAsync(job.Id, JobStatus.Completed);
            var capture = await fixture.NextCaptureAsync();
            Assert.IsTrue(capture.Disposed.Task.IsCompleted);
        }

        Assert.HasCount(2, await fixture.ReadJobsAsync());
        Assert.IsEmpty(await fixture.ReadUnfinishedAsync());
    }

    [TestMethod]
    public async Task StartAsync_PreparationFails_ReportsErrorAndPersistsFailedJob()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        fixture.ConfigureCapture = capture => capture.PreparationFailure = new IOException("Room lookup failed.");
        await Assert.ThrowsAsync<IOException>(() => fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));

        var job = (await fixture.ReadJobsAsync()).Single();
        Assert.AreEqual(JobStatus.Failed.ToString(), job.Status);
        Assert.IsNotNull(job.EndTime);
        var capture = await fixture.NextCaptureAsync();
        Assert.IsFalse(capture.Started.Task.IsCompleted);
        Assert.IsTrue(capture.Disposed.Task.IsCompleted);
        fixture.ConfigureCapture = null;
        Assert.IsTrue(await fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
    }

    [TestMethod]
    public async Task StartAsync_DeadlineExpiresDuringPreparation_ReportsTimeoutInsteadOfDuplicate()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        fixture.ConfigureCapture = capture => capture.OnPrepared =
            () => fixture.Clock.Advance(TimeSpan.FromSeconds(60));
        await Assert.ThrowsAsync<TimeoutException>(() =>
            fixture.Manager.StartAsync(1, 30, testContext.CancellationToken));

        var job = (await fixture.ReadJobsAsync()).Single();
        Assert.AreEqual(JobStatus.Terminated.ToString(), job.Status);
        var capture = await fixture.NextCaptureAsync();
        Assert.IsFalse(capture.Started.Task.IsCompleted);
        Assert.IsTrue(capture.Disposed.Task.IsCompleted);
        Assert.IsEmpty(await fixture.ReadUnfinishedAsync());
    }

    [TestMethod]
    public async Task StopAsync_PreparationPending_CancelsStartupAndFinalizesOriginalJob()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        var preparation = CreateSignal();
        fixture.ConfigureCapture = capture => capture.PreparationGate = preparation.Task;
        var starting = fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken);
        var capture = await fixture.NextCaptureAsync();
        Assert.IsTrue(await fixture.Manager.StopAsync(1, testContext.CancellationToken));
        await Assert.ThrowsAsync<OperationCanceledException>(() => starting);

        Assert.IsFalse(capture.Started.Task.IsCompleted);
        Assert.IsTrue(capture.Disposed.Task.IsCompleted);
        Assert.AreEqual(JobStatus.Cancelled.ToString(), (await fixture.ReadJobsAsync()).Single().Status);
        Assert.IsEmpty(await fixture.ReadUnfinishedAsync());
    }

    [TestMethod]
    public async Task ExecuteAsync_CaptureFails_PersistsFailedInsteadOfCompleted()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        fixture.ConfigureCapture = capture => capture.CaptureFailure = new IOException("Capture failed.");
        Assert.IsTrue(await fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
        var job = (await fixture.ReadJobsAsync()).Single();
        await fixture.WaitForStatusAsync(job.Id, JobStatus.Failed);

        Assert.IsNotNull((await fixture.ReadJobsAsync()).Single().EndTime);
        Assert.IsEmpty(await fixture.ReadUnfinishedAsync());
        Assert.IsTrue((await fixture.NextCaptureAsync()).Disposed.Task.IsCompleted);
    }

    [TestMethod]
    public async Task StopAsync_UnrelatedCancellationDuringCleanup_ReportsFailureInsteadOfSuccessfulStop()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        fixture.ConfigureCapture = capture => capture.CleanupFailure =
            new OperationCanceledException("Final persistence was cancelled independently.");
        Assert.IsTrue(await fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
        var capture = await fixture.NextCaptureAsync();
        await capture.Started.Task.WaitAsync(TestTimeout, testContext.CancellationToken);

        await Assert.ThrowsAsync<OperationCanceledException>(() =>
            fixture.Manager.StopAsync(1, testContext.CancellationToken));
        Assert.AreEqual(JobStatus.Failed.ToString(), (await fixture.ReadJobsAsync()).Single().Status);
        Assert.IsTrue(capture.Disposed.Task.IsCompleted);
        Assert.IsFalse(testContext.CancellationToken.IsCancellationRequested);
    }

    [TestMethod]
    public async Task ExecuteAsync_HostRestart_LeavesRunningAndResumesSameJobWithRemainingDuration()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        Assert.IsTrue(await fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
        var firstCapture = await fixture.NextCaptureAsync();
        await firstCapture.Started.Task.WaitAsync(TestTimeout, testContext.CancellationToken);
        var original = (await fixture.ReadJobsAsync()).Single();
        await ((IHostedService)fixture.Manager).StopAsync(testContext.CancellationToken);

        Assert.IsTrue(firstCapture.Disposed.Task.IsCompleted);
        var interrupted = (await fixture.ReadJobsAsync()).Single();
        Assert.AreEqual(JobStatus.Running.ToString(), interrupted.Status);
        Assert.IsNull(interrupted.EndTime);
        fixture.Clock.Advance(TimeSpan.FromSeconds(120));
        await fixture.RestartManagerAsync();
        var resumed = await fixture.NextCaptureAsync();
        await resumed.Started.Task.WaitAsync(TestTimeout, testContext.CancellationToken);

        Assert.AreEqual(TimeSpan.FromSeconds(3480), resumed.Duration);
        var recovered = (await fixture.ReadJobsAsync()).Single();
        Assert.AreEqual(original.Id, recovered.Id);
        Assert.AreEqual(original.StartTime, recovered.StartTime);
        Assert.AreEqual(original.Duration, recovered.Duration);
        Assert.IsTrue(await fixture.Manager.StopAsync(1, testContext.CancellationToken));
    }

    [TestMethod]
    public async Task StartAsync_RequestTokenCanceledAfterAcceptance_DoesNotCancelCapture()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        using var requestCts = CancellationTokenSource.CreateLinkedTokenSource(testContext.CancellationToken);
        Assert.IsTrue(await fixture.Manager.StartAsync(1, 3600, requestCts.Token));
        var capture = await fixture.NextCaptureAsync();
        await capture.Started.Task.WaitAsync(TestTimeout, testContext.CancellationToken);
        await requestCts.CancelAsync();

        Assert.IsFalse(capture.CancellationToken.IsCancellationRequested);
        Assert.IsTrue(await fixture.Manager.StopAsync(1, testContext.CancellationToken));
    }

    [TestMethod]
    public async Task StopAsync_CallerCancelsWait_StopIntentStillCompletes()
    {
        var release = CreateSignal();
        await using var fixture = await Fixture.CreateAsync(testContext);
        fixture.ConfigureCapture = capture => capture.CleanupGate = release.Task;
        using var requestCts = CancellationTokenSource.CreateLinkedTokenSource(testContext.CancellationToken);
        try
        {
            Assert.IsTrue(await fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
            var capture = await fixture.NextCaptureAsync();
            await capture.Started.Task.WaitAsync(TestTimeout, testContext.CancellationToken);
            var jobId = (await fixture.ReadJobsAsync()).Single().Id;
            var stopping = fixture.Manager.StopAsync(1, requestCts.Token);
            await capture.CleanupStarted.Task.WaitAsync(TestTimeout, testContext.CancellationToken);
            await requestCts.CancelAsync();
            await Assert.ThrowsAsync<OperationCanceledException>(() => stopping);
            Assert.AreEqual(JobStatus.Stopping.ToString(), (await fixture.ReadJobsAsync()).Single().Status);

            release.SetResult();
            await fixture.WaitForStatusAsync(jobId, JobStatus.Cancelled);
            Assert.IsEmpty(await fixture.ReadUnfinishedAsync());
        }
        finally
        {
            release.TrySetResult();
        }
    }

    [TestMethod]
    public async Task StopAsync_CallerCancelsDuringCommit_DurableStopCommandStillCompletes()
    {
        var releaseSave = CreateSignal();
        await using var fixture = await Fixture.CreateAsync(testContext);
        using var requestCts = CancellationTokenSource.CreateLinkedTokenSource(testContext.CancellationToken);
        try
        {
            Assert.IsTrue(await fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
            var capture = await fixture.NextCaptureAsync();
            await capture.Started.Task.WaitAsync(TestTimeout, testContext.CancellationToken);
            var jobId = (await fixture.ReadJobsAsync()).Single().Id;
            fixture.Observer.StopSaveGate = releaseSave.Task;
            var stopping = fixture.Manager.StopAsync(1, requestCts.Token);
            await fixture.Observer.StopSaveStarted.Task.WaitAsync(TestTimeout, testContext.CancellationToken);
            await requestCts.CancelAsync();
            await Assert.ThrowsAsync<OperationCanceledException>(() => stopping);

            releaseSave.SetResult();
            await fixture.WaitForStatusAsync(jobId, JobStatus.Cancelled);
            Assert.IsEmpty(await fixture.ReadUnfinishedAsync());
        }
        finally
        {
            releaseSave.TrySetResult();
        }
    }

    [TestMethod]
    public async Task ExecuteAsync_RecoveryFails_FaultsHostAndUnblocksQueuedRequest()
    {
        var recovery = new TaskCompletionSource<List<CaptureJob>>(TaskCreationOptions.RunContinuationsAsynchronously);
        var repository = new Mock<ICaptureJobRepository>();
        repository.Setup(r => r.GetUnfinishedJobsAsync(It.IsAny<CancellationToken>())).Returns(recovery.Task);
        await using var services = new ServiceCollection()
            .AddScoped(_ => repository.Object)
            .BuildServiceProvider();
        using var manager = new CaptureJobManager(services.GetRequiredService<IServiceScopeFactory>(),
            TimeProvider.System, NullLogger<CaptureJobManager>.Instance);
        await ((IHostedService)manager).StartAsync(testContext.CancellationToken);
        var starting = manager.StartAsync(1, 3600, testContext.CancellationToken);
        recovery.SetException(new IOException("Database unavailable."));

        await Assert.ThrowsAsync<IOException>(() => manager.ExecuteTask!.WaitAsync(TestTimeout, testContext.CancellationToken));
        await Assert.ThrowsAsync<InvalidOperationException>(() => starting.WaitAsync(TestTimeout, testContext.CancellationToken));
    }

    [TestMethod]
    public async Task ExecuteAsync_FinalStatusWriteFails_DoesNotReportDurableCompletion()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        Assert.IsTrue(await fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
        var capture = await fixture.NextCaptureAsync();
        await capture.Started.Task.WaitAsync(TestTimeout, testContext.CancellationToken);
        fixture.Observer.FailCompletion = true;
        capture.Finish.SetResult();
        await Assert.ThrowsAsync<IOException>(() =>
            fixture.Manager.ExecuteTask!.WaitAsync(TestTimeout, testContext.CancellationToken));

        var job = (await fixture.ReadJobsAsync()).Single();
        Assert.AreEqual(JobStatus.Running.ToString(), job.Status);
        Assert.IsNull(job.EndTime);
        Assert.IsTrue(capture.Disposed.Task.IsCompleted);
    }

    [TestMethod]
    public async Task UpdateJobStatusAsync_MultipleRecordsForRoom_UpdatesOnlySpecifiedJobId()
    {
        await using var fixture = await Fixture.CreateAsync(testContext, clock =>
        [
            CreateJob(11, 1, clock.GetUtcNow(), 3600),
                CreateJob(12, 1, clock.GetUtcNow(), 3600)
        ], startManager: false);
        await using var scope = fixture.Services.CreateAsyncScope();
        var repository = scope.ServiceProvider.GetRequiredService<ICaptureJobRepository>();
        await repository.UpdateJobStatusAsync(11, JobStatus.Failed, testContext.CancellationToken);

        var jobs = await fixture.ReadJobsAsync();
        Assert.AreEqual(JobStatus.Failed.ToString(), jobs.Single(j => j.Id == 11).Status);
        Assert.AreEqual(JobStatus.Running.ToString(), jobs.Single(j => j.Id == 12).Status);
        Assert.IsNull(jobs.Single(j => j.Id == 12).EndTime);
    }

    [TestMethod]
    public async Task CreateJobAsync_StopIntentExists_RejectsDuplicateUntilFinalized()
    {
        await using var fixture = await Fixture.CreateAsync(testContext, clock =>
        [
            CreateJob(11, 1, clock.GetUtcNow(), 3600, JobStatus.Stopping)
        ], startManager: false);
        await using var scope = fixture.Services.CreateAsyncScope();
        var repository = scope.ServiceProvider.GetRequiredService<ICaptureJobRepository>();
        Assert.IsNull(await repository.CreateJobAsync(1, 3600, testContext.CancellationToken));
        await repository.UpdateJobStatusAsync(11, JobStatus.Cancelled, testContext.CancellationToken);
        var replacement = await repository.CreateJobAsync(1, 3600, testContext.CancellationToken);

        Assert.IsNotNull(replacement);
        Assert.AreNotEqual(11, replacement.Id);
    }

    [TestMethod]
    public async Task GetActiveJob_StoppingJob_RemainsVisibleUntilFinalized()
    {
        await using var fixture = await Fixture.CreateAsync(testContext, clock =>
            [CreateJob(11, 1, clock.GetUtcNow(), 3600, JobStatus.Stopping)], startManager: false);
        await using var scope = fixture.Services.CreateAsyncScope();
        var cache = new Mock<IConnectionMultiplexer>();
        var queries = new DanmakuQueries(scope.ServiceProvider.GetRequiredService<DyDanmakuDbContext>(),
            cache.Object, NullLogger<DanmakuQueries>.Instance);
        var active = await queries.GetActiveJob(1, testContext.CancellationToken);

        Assert.AreEqual(HttpStatusCode.OK, active.Status);
        Assert.IsNotNull(active.Data);
        Assert.AreEqual(JobStatus.Stopping.ToString(), active.Data.Status);
        await scope.ServiceProvider.GetRequiredService<ICaptureJobRepository>()
            .UpdateJobStatusAsync(11, JobStatus.Cancelled, testContext.CancellationToken);
        Assert.AreEqual(HttpStatusCode.NotFound,
            (await queries.GetActiveJob(1, testContext.CancellationToken)).Status);
        cache.VerifyNoOtherCalls();
    }

    [TestMethod]
    public async Task Handle_ConnectionFailsAfterAcceptance_ReturnsExistingRoomAndRecordsFailure()
    {
        await using var fixture = await Fixture.CreateAsync(testContext, startManager: false, useRealCaptureService: true);
        await using var scope = fixture.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<DyDanmakuDbContext>();
        db.Rooms.Add(new Room { RoomId = 1, RoomName = "Test room" });
        await db.SaveChangesAsync(testContext.CancellationToken);
        await ((IHostedService)fixture.Manager).StartAsync(testContext.CancellationToken);
        var handler = new StartCaptureJobHandler(fixture.Manager, NullLogger<StartCaptureJobHandler>.Instance,
            scope.ServiceProvider.GetRequiredService<ICaptureJobRepository>());
        var response = await handler.Handle(new StartCaptureJobCommand(1), testContext.CancellationToken);

        Assert.AreEqual(HttpStatusCode.OK, response.Status);
        Assert.IsNotNull(response.Data);
        Assert.AreEqual("Test room", response.Data.RoomName);
        var job = (await fixture.ReadJobsAsync()).Single();
        await fixture.WaitForStatusAsync(job.Id, JobStatus.Failed);
        Assert.IsEmpty(await fixture.ReadUnfinishedAsync());
    }

    [TestMethod]
    public async Task ExecuteAsync_ScopeDisposalFails_PersistsDisposalFailureInsteadOfCompleted()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        fixture.ConfigureCapture = capture =>
        {
            capture.DisposalFailure = new IOException("Scope disposal failed.");
            capture.Finish.TrySetResult();
        };
        Assert.IsTrue(await fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
        var startedJobs = await fixture.ReadJobsAsync();
        Assert.HasCount(1, startedJobs, "The accepted job must be readable from another scope.");
        var job = startedJobs.Single();
        await fixture.WaitForStatusAsync(job.Id, JobStatus.Failed);

        var persistedJobs = await fixture.ReadJobsAsync();
        Assert.HasCount(1, persistedJobs, "The failed job record must remain in the database.");
        var persistedJob = persistedJobs.Single();
        Assert.AreEqual(JobStatus.Failed.ToString(), persistedJob.Status, "The Failed notification must reflect the persisted job status.");
        Assert.AreEqual("Disposal:IOException", persistedJob.FailureReason);
        Assert.IsEmpty(await fixture.ReadUnfinishedAsync());
    }

    [TestMethod]
    public async Task StopAsync_CancellationCallbackFails_PersistsFailureAndReportsError()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        Assert.IsTrue(await fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
        var capture = await fixture.NextCaptureAsync();
        await capture.Started.Task.WaitAsync(TestTimeout, testContext.CancellationToken);
        using var registration = capture.CancellationToken.Register(() => throw new IOException("Callback failed."));

        await Assert.ThrowsAsync<AggregateException>(() => fixture.Manager.StopAsync(1, testContext.CancellationToken));
        var job = (await fixture.ReadJobsAsync()).Single();
        Assert.AreEqual(JobStatus.Failed.ToString(), job.Status);
        Assert.AreEqual("CancellationCallbacks:AggregateException", job.FailureReason);
        Assert.IsTrue(capture.Disposed.Task.IsCompleted);
    }

    [TestMethod]
    [DataRow(false)]
    [DataRow(true)]
    public async Task GetPagedCaptureJobs_PreparationFails_ExposesPersistedDiagnosticWithoutExceptionDetails(bool roomExists)
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        await using var scope = fixture.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<DyDanmakuDbContext>();
        if (roomExists)
        {
            db.Rooms.Add(new Room { RoomId = 1, RoomName = "Test room" });
            await db.SaveChangesAsync(testContext.CancellationToken);
        }

        fixture.ConfigureCapture = capture => capture.PreparationFailure = new IOException("private-detail");
        await Assert.ThrowsAsync<IOException>(() => fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
        var cache = new Mock<IConnectionMultiplexer>(MockBehavior.Strict);
        var queries = new DanmakuQueries(db, cache.Object, NullLogger<DanmakuQueries>.Instance);
        var response = await queries.GetPagedCaptureJobs(
            new CaptureJobRequest { RoomId = 1, Status = JobStatus.Failed.ToString() }, testContext.CancellationToken);

        Assert.AreEqual(HttpStatusCode.OK, response.Status);
        Assert.AreEqual(1, response.Total);
        var dto = response.Data.Single();
        Assert.AreEqual((await fixture.ReadJobsAsync()).Single().Id, dto.Id);
        Assert.AreEqual(roomExists ? "Test room" : null, dto.RoomName);
        Assert.AreEqual("Preparation:IOException", dto.FailureReason);
        var json = JsonSerializer.Serialize(dto, new JsonSerializerOptions(JsonSerializerDefaults.Web));
        using var document = JsonDocument.Parse(json);
        Assert.AreEqual("Preparation:IOException", document.RootElement.GetProperty("failureReason").GetString());
        Assert.IsFalse(json.Contains("private-detail", StringComparison.Ordinal));
        cache.VerifyNoOtherCalls();
    }

    private static CaptureJob CreateJob(int id, int roomId, DateTimeOffset start, int duration, JobStatus status = JobStatus.Running)
    {
        return new CaptureJob
        {
            Id = id,
            RoomId = roomId,
            StartTime = start,
            Duration = duration,
            Status = status.ToString()
        };
    }

    private static TaskCompletionSource CreateSignal()
    {
        return new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
    }

    private sealed class Fixture(TestContext context, ServiceProvider services,
        FixedClock clock, JobStateObserver observer, Channel<ControlledCapture> captures) : IAsyncDisposable
    {
        public ServiceProvider Services { get; } = services;
        public FixedClock Clock { get; } = clock;
        public JobStateObserver Observer { get; } = observer;
        public CaptureJobManager Manager { get; private set; } = CreateManager(services, clock);
        public Action<ControlledCapture>? ConfigureCapture { get; set; }

        public static async Task<Fixture> CreateAsync(TestContext context,
            Func<FixedClock, CaptureJob[]>? seed = null, bool startManager = true, bool useRealCaptureService = false)
        {
            var databaseName = Guid.NewGuid().ToString("N");
            var databaseRoot = new InMemoryDatabaseRoot();
            var audit = new AuditableEntityInterceptor(new HttpContextAccessor());
            var clock = new FixedClock();
            var observer = new JobStateObserver();
            var captures = Channel.CreateUnbounded<ControlledCapture>();
            Fixture? fixture = null;
            var registrations = new ServiceCollection()
                .AddSingleton<TimeProvider>(clock)
                .AddDbContext<DyDanmakuDbContext>(options => options.UseInMemoryDatabase(databaseName, databaseRoot).AddInterceptors(audit, observer))
                .AddScoped<ICaptureJobRepository, CaptureJobRepository>()
                .AddScoped<IDanmakuCaptureService>(_ =>
                {
                    var capture = new ControlledCapture();
                    fixture?.ConfigureCapture?.Invoke(capture);
                    captures.Writer.TryWrite(capture);
                    return capture;
                });
            if (useRealCaptureService)
            {
                registrations.AddLogging();
                registrations.AddHttpClient();
                registrations.AddSingleton<IConfiguration>(new ConfigurationBuilder()
                    .AddInMemoryCollection(new Dictionary<string, string?>
                    {
                        // An unsupported URI scheme fails before making any external connection.
                        ["Douyu:Apis:DanmakuUrl"] = "invalid://localhost"
                    }).Build());
                registrations.AddTransient<DyDanmakuClient>();
                registrations.AddScoped<IDanmakuCaptureService, DanmakuCaptureService>();
            }
            var services = registrations.BuildServiceProvider(
                new ServiceProviderOptions { ValidateScopes = true, ValidateOnBuild = true });
            fixture = new Fixture(context, services, clock, observer, captures);
            await using (var scope = services.CreateAsyncScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<DyDanmakuDbContext>();
                await db.Database.EnsureCreatedAsync(context.CancellationToken);
                if (seed is not null)
                {
                    db.CaptureJobs.AddRange(seed(clock));
                    await db.SaveChangesAsync(context.CancellationToken);
                }
            }
            if (startManager)
            {
                await ((IHostedService)fixture.Manager).StartAsync(context.CancellationToken);
            }
            return fixture;
        }

        public async Task<ControlledCapture> NextCaptureAsync()
        {
            return await captures.Reader.ReadAsync(context.CancellationToken).AsTask()
                .WaitAsync(TestTimeout, context.CancellationToken);
        }

        public List<ControlledCapture> DrainCaptures()
        {
            var results = new List<ControlledCapture>();
            while (captures.Reader.TryRead(out var capture))
            {
                results.Add(capture);
            }
            return results;
        }

        public async Task WaitForStatusAsync(int jobId, JobStatus status)
        {
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(context.CancellationToken);
            timeout.CancelAfter(TestTimeout);
            while (true)
            {
                var update = await Observer.Updates.Reader.ReadAsync(timeout.Token);
                if (update == (jobId, status.ToString()))
                {
                    return;
                }
            }
        }

        public async Task<List<CaptureJob>> ReadJobsAsync()
        {
            await using var scope = Services.CreateAsyncScope();
            return await scope.ServiceProvider.GetRequiredService<DyDanmakuDbContext>().CaptureJobs
                .AsNoTracking().OrderBy(j => j.Id).ToListAsync(context.CancellationToken);
        }

        public async Task<List<CaptureJob>> ReadUnfinishedAsync()
        {
            await using var scope = Services.CreateAsyncScope();
            return await scope.ServiceProvider.GetRequiredService<ICaptureJobRepository>()
                .GetUnfinishedJobsAsync(context.CancellationToken);
        }

        public async Task RestartManagerAsync()
        {
            await ((IHostedService)Manager).StopAsync(context.CancellationToken);
            Manager.Dispose();
            Manager = CreateManager(Services, Clock);
            await ((IHostedService)Manager).StartAsync(context.CancellationToken);
        }

        public async ValueTask DisposeAsync()
        {
            // Cleanup must still be joined when the test's own-token has been cancelled.
            await ((IHostedService)Manager).StopAsync(CancellationToken.None).WaitAsync(TestTimeout, context.CancellationToken);
            Manager.Dispose();
            await Services.DisposeAsync();
        }

        private static CaptureJobManager CreateManager(ServiceProvider services, TimeProvider clock)
        {
            return new CaptureJobManager(services.GetRequiredService<IServiceScopeFactory>(), clock, NullLogger<CaptureJobManager>.Instance);
        }
    }

    private sealed class FixedClock : TimeProvider
    {
        private DateTimeOffset _now = DateTimeOffset.UtcNow;
        public override DateTimeOffset GetUtcNow() => _now;
        public void Advance(TimeSpan duration) => _now += duration;
    }

    private sealed class ControlledCapture : IDanmakuCaptureService, IAsyncDisposable
    {
        public TaskCompletionSource Started { get; } = CreateSignal();
        public TaskCompletionSource Finish { get; } = CreateSignal();
        public TaskCompletionSource CleanupStarted { get; } = CreateSignal();
        public TaskCompletionSource DisposalStarted { get; } = CreateSignal();
        public TaskCompletionSource Disposed { get; } = CreateSignal();
        public Task CleanupGate { get; set; } = Task.CompletedTask;
        public Task DisposalGate { get; set; } = Task.CompletedTask;
        public Task PreparationGate { get; set; } = Task.CompletedTask;
        public Action? OnPrepared { get; set; }
        public Exception? PreparationFailure { get; set; }
        public Exception? CaptureFailure { get; set; }
        public Exception? CleanupFailure { get; set; }
        public Exception? DisposalFailure { get; set; }
        public CancellationToken CancellationToken { get; private set; }
        public TimeSpan Duration { get; private set; }

        public async Task PrepareAsync(int roomId, CancellationToken cancellationToken)
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (PreparationFailure is not null)
            {
                throw PreparationFailure;
            }
            await PreparationGate.WaitAsync(cancellationToken);
            OnPrepared?.Invoke();
        }

        public async Task CaptureAsync(int roomId, TimeSpan duration, CancellationToken cancellationToken)
        {
            Duration = duration;
            CancellationToken = cancellationToken;
            Started.TrySetResult();
            try
            {
                if (CaptureFailure is not null)
                {
                    throw CaptureFailure;
                }
                await Finish.Task.WaitAsync(cancellationToken);
            }
            finally
            {
                CleanupStarted.TrySetResult();
                await CleanupGate;
                if (CleanupFailure is not null)
                {
                    throw CleanupFailure;
                }
            }
        }

        public async ValueTask DisposeAsync()
        {
            DisposalStarted.TrySetResult();
            await DisposalGate;
            if (DisposalFailure is not null)
            {
                throw DisposalFailure;
            }
            Disposed.TrySetResult();
        }
    }

    private sealed class JobStateObserver : SaveChangesInterceptor
    {
        public Channel<(int JobId, string Status)> Updates { get; } = Channel.CreateUnbounded<(int, string)>();
        public bool FailCompletion { get; set; }
        public Task StopSaveGate { get; set; } = Task.CompletedTask;
        public TaskCompletionSource StopSaveStarted { get; } = CreateSignal();

        public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData eventData,
            InterceptionResult<int> result, CancellationToken cancellationToken = default)
        {
            if (eventData.Context!.ChangeTracker.Entries<CaptureJob>()
                .Any(e => e.Entity.Status == JobStatus.Stopping.ToString()))
            {
                StopSaveStarted.TrySetResult();
                await StopSaveGate.WaitAsync(cancellationToken);
            }

            if (FailCompletion && eventData.Context!.ChangeTracker.Entries<CaptureJob>()
                .Any(e => e.Entity.Status == JobStatus.Completed.ToString()))
            {
                throw new IOException("Final state cannot be persisted.");
            }
            return result;
        }

        public override ValueTask<int> SavedChangesAsync(SaveChangesCompletedEventData eventData,
            int result, CancellationToken cancellationToken = default)
        {
            foreach (var entry in eventData.Context!.ChangeTracker.Entries<CaptureJob>())
            {
                Updates.Writer.TryWrite((entry.Entity.Id, entry.Entity.Status));
            }
            return ValueTask.FromResult(result);
        }
    }

}
