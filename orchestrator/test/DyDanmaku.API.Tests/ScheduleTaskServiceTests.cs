using System.Globalization;
using System.Threading.Channels;

using DyDanmaku.API.Application.Interfaces;
using DyDanmaku.API.Application.Services;

using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Time.Testing;

using Moq;

namespace DyDanmaku.API.Tests;

[TestClass]
public class ScheduleTaskServiceTests(TestContext testContext)
{
    private static readonly TimeSpan TestTimeout = TimeSpan.FromSeconds(10);
    private static readonly DateTimeOffset Start = new(2026, 2, 1, 15, 29, 0, TimeSpan.Zero);

    [TestMethod]
    public async Task ExecuteAsync_AdjacentSchedules_TriggersOnlyWhenEachRoomIsDue()
    {
        await using var fixture = new Fixture(testContext, Start, TaskConfig(1, "15:30"), TaskConfig(2, "15:31"));
        await fixture.StartAsync();
        Assert.IsEmpty(fixture.DrainStarts());

        await fixture.AdvanceAsync(TimeSpan.FromMinutes(1));
        Assert.AreEqual((1, 3600), await fixture.NextStartAsync());
        Assert.IsEmpty(fixture.DrainStarts());

        await fixture.AdvanceAsync(TimeSpan.FromMinutes(1));
        Assert.AreEqual((2, 3600), await fixture.NextStartAsync());
        Assert.IsEmpty(fixture.DrainStarts());
    }

    [TestMethod]
    [DataRow(6 * TimeSpan.TicksPerMinute, true)]
    [DataRow(6 * TimeSpan.TicksPerMinute + 1, false)]
    public async Task ExecuteAsync_RuntimeDelay_RespectsFiveMinuteGraceBoundary(long ticks, bool shouldStart)
    {
        await using var fixture = new Fixture(testContext, Start, TaskConfig(1, "15:30"));
        await fixture.StartAsync();
        await fixture.AdvanceAsync(TimeSpan.FromTicks(ticks));

        Assert.HasCount(shouldStart ? 1 : 0, fixture.DrainStarts());
        await fixture.AdvanceAsync(TimeSpan.FromHours(1));
        Assert.IsEmpty(fixture.DrainStarts());
    }

    [TestMethod]
    public async Task ExecuteAsync_StartupAfterScheduledTime_DoesNotBackfillButRunsNextDay()
    {
        await using var fixture = new Fixture(testContext, Start.AddMinutes(2), TaskConfig(1, "15:30"));
        await fixture.StartAsync();
        Assert.IsEmpty(fixture.DrainStarts());

        await fixture.AdvanceAsync(TimeSpan.FromHours(24) - TimeSpan.FromMinutes(1));
        Assert.AreEqual((1, 3600), await fixture.NextStartAsync());
        Assert.IsEmpty(fixture.DrainStarts());
    }

    [TestMethod]
    public async Task ExecuteAsync_OneRoomFails_AttemptsOtherRoomsWithoutRetryingFailedSlot()
    {
        await using var fixture = new Fixture(testContext, Start, TaskConfig(1, "15:30"), TaskConfig(2, "15:30"));
        fixture.OnStart = (roomId, _, _) => roomId == 1
            ? Task.FromException<bool>(new IOException("Preparation failed."))
            : Task.FromResult(true);
        await fixture.StartAsync();
        await fixture.AdvanceAsync(TimeSpan.FromMinutes(1));

        Assert.AreSequenceEqual([(1, 3600), (2, 3600)], fixture.DrainStarts());
        await fixture.AdvanceAsync(TimeSpan.FromHours(1));
        Assert.IsEmpty(fixture.DrainStarts());
    }

    [TestMethod]
    public async Task ExecuteAsync_ConfigurationReload_PreservesConsumedSlotAndUsesNewDuration()
    {
        await using var fixture = new Fixture(testContext, Start, TaskConfig(1, "15:30"));
        await fixture.StartAsync();
        await fixture.AdvanceAsync(TimeSpan.FromMinutes(1));
        Assert.AreEqual((1, 3600), await fixture.NextStartAsync());
        fixture.Configuration["Douyu:ScheduledCapture:Tasks:0:Duration"] = "7200";

        await fixture.AdvanceAsync(TimeSpan.FromHours(1));
        Assert.IsEmpty(fixture.DrainStarts());
        await fixture.AdvanceAsync(TimeSpan.FromHours(23));
        Assert.AreEqual((1, 7200), await fixture.NextStartAsync());
        Assert.IsEmpty(fixture.DrainStarts());
    }

    [TestMethod]
    public async Task ExecuteAsync_EmptyConfiguration_DetectsNewScheduleOnNextPoll()
    {
        await using var fixture = new Fixture(testContext, Start);
        await fixture.StartAsync();
        Assert.IsEmpty(fixture.DrainStarts());
        fixture.Configure(0, TaskConfig(1, "16:30"));

        await fixture.AdvanceAsync(TimeSpan.FromHours(1));
        Assert.IsEmpty(fixture.DrainStarts());
        await fixture.AdvanceAsync(TimeSpan.FromMinutes(1));
        Assert.AreEqual((1, 3600), await fixture.NextStartAsync());
    }

    [TestMethod]
    public async Task ExecuteAsync_NonUtcLocalZone_UsesLocalCalendarTime()
    {
        await using var fixture = new Fixture(testContext, Start.AddHours(-8), TaskConfig(1, "15:30"));
        fixture.Clock.Inner.SetLocalTimeZone(TimeZoneInfo.CreateCustomTimeZone(
            "Test UTC+8", TimeSpan.FromHours(8), "Test UTC+8", "Test UTC+8"));
        await fixture.StartAsync();
        await fixture.AdvanceAsync(TimeSpan.FromMinutes(1));

        Assert.AreEqual((1, 3600), await fixture.NextStartAsync());
        Assert.IsEmpty(fixture.DrainStarts());
    }

    [TestMethod]
    public async Task ExecuteAsync_NonexistentDstTime_SkipsTransitionDay()
    {
        await using var fixture = new Fixture(testContext,
            new DateTimeOffset(2026, 3, 8, 6, 0, 0, TimeSpan.Zero), TaskConfig(1, "02:30"));
        fixture.Clock.Inner.SetLocalTimeZone(CreateDstZone());
        await fixture.StartAsync();
        await fixture.AdvanceAsync(TimeSpan.FromHours(1));
        Assert.IsEmpty(fixture.DrainStarts());

        await fixture.AdvanceAsync(TimeSpan.FromHours(23));
        Assert.IsEmpty(fixture.DrainStarts());
        await fixture.AdvanceAsync(TimeSpan.FromMinutes(30));
        Assert.AreEqual((1, 3600), await fixture.NextStartAsync());
    }

    [TestMethod]
    public async Task ExecuteAsync_AmbiguousDstTime_RunsOnlyAtEarlierOccurrence()
    {
        await using var fixture = new Fixture(testContext,
            new DateTimeOffset(2026, 11, 1, 5, 29, 0, TimeSpan.Zero), TaskConfig(1, "01:30"));
        fixture.Clock.Inner.SetLocalTimeZone(CreateDstZone());
        await fixture.StartAsync();
        await fixture.AdvanceAsync(TimeSpan.FromMinutes(1));
        Assert.AreEqual((1, 3600), await fixture.NextStartAsync());

        await fixture.AdvanceAsync(TimeSpan.FromHours(1));
        Assert.IsEmpty(fixture.DrainStarts());
        await fixture.AdvanceAsync(TimeSpan.FromHours(24));
        Assert.AreEqual((1, 3600), await fixture.NextStartAsync());
    }

    [TestMethod]
    [DataRow(0, 0, "00:00")]
    [DataRow(23, 59, "23:59")]
    public async Task ExecuteAsync_CannonicalTimeBoundaries_StartsConfiguredRoom(int hour, int minute, string time)
    {
        await using var fixture = new Fixture(testContext,
            new DateTimeOffset(2026, 2, 1, hour, minute, 0, TimeSpan.Zero), TaskConfig(1, time));
        fixture.Clock.Inner.SetLocalTimeZone(TimeZoneInfo.Utc);
        await fixture.StartAsync();

        Assert.AreEqual((1, 3600), await fixture.NextStartAsync());
        Assert.IsEmpty(fixture.DrainStarts());
    }

    [TestMethod]
    [DataRow(0, 3600, "15:30")]
    [DataRow(1, 0, "15:30")]
    [DataRow(1, 3600, "24:00")]
    [DataRow(1, 3600, "15:60")]
    [DataRow(1, 3600, "9:00")]
    public async Task ExecuteAsync_InvalidConfiguration_FaultsInsteadOfUsingDefaultTime(
        int roomId, int duration, string time)
    {
        await using var fixture = new Fixture(testContext, Start, TaskConfig(roomId, time, duration));
        await fixture.Service.StartAsync(testContext.CancellationToken);
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            fixture.Service.ExecuteTask!.WaitAsync(TestTimeout, testContext.CancellationToken));
        Assert.IsEmpty(fixture.DrainStarts());
    }

    [TestMethod]
    public async Task ExecuteAsync_DuplicateRoomAndTime_FaultsBeforeTriggering()
    {
        await using var fixture = new Fixture(testContext, Start, TaskConfig(1, "15:30"), TaskConfig(1, "15:30"));
        await fixture.Service.StartAsync(testContext.CancellationToken);
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            fixture.Service.ExecuteTask!.WaitAsync(TestTimeout, testContext.CancellationToken));
        Assert.IsEmpty(fixture.DrainStarts());
    }

    [TestMethod]
    public async Task StopAsync_TriggerPending_CancelsAndWaitsForTriggerCleanup()
    {
        var cancelled = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var cleanup = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        await using var fixture = new Fixture(testContext, Start.AddMinutes(1), TaskConfig(1, "15:30"));
        fixture.OnStart = async (_, _, token) =>
        {
            try
            {
                await Task.Delay(Timeout.Infinite, token);
            }
            finally
            {
                cancelled.TrySetResult();
                await cleanup.Task;
            }
            return true;
        };
        try
        {
            await fixture.Service.StartAsync(testContext.CancellationToken);
            await fixture.NextStartAsync();
            var stopping = fixture.Service.StopAsync(testContext.CancellationToken);
            await cancelled.Task.WaitAsync(TestTimeout, testContext.CancellationToken);
            Assert.IsFalse(stopping.IsCompleted);

            cleanup.TrySetResult();
            await stopping.WaitAsync(TestTimeout, testContext.CancellationToken);
            fixture.Clock.Inner.Advance(TimeSpan.FromDays(1));
            Assert.IsEmpty(fixture.DrainStarts());
        }
        finally
        {
            cleanup.TrySetResult();
        }
    }

    private static ScheduledCaptureConfig TaskConfig(int roomId, string time, int duration = 3600)
    {
        return new ScheduledCaptureConfig { RoomId = roomId, StartTime = time, Duration = duration };
    }

    private static TimeZoneInfo CreateDstZone()
    {
        var rule = TimeZoneInfo.AdjustmentRule.CreateAdjustmentRule(
            new DateTime(2026, 1, 1), new DateTime(2026, 12, 31), TimeSpan.FromHours(1),
            TimeZoneInfo.TransitionTime.CreateFloatingDateRule(new DateTime(1, 1, 1, 2, 0, 0), 3, 2, DayOfWeek.Sunday),
            TimeZoneInfo.TransitionTime.CreateFloatingDateRule(new DateTime(1, 1, 1, 2, 0, 0), 11, 1, DayOfWeek.Sunday));
        return TimeZoneInfo.CreateCustomTimeZone("Test DST", TimeSpan.FromHours(-5),
            "Test DST", "Test Standard", "Test Daylight", [rule]);
    }

    private sealed class Fixture : IAsyncDisposable
    {
        private readonly TestContext _context;
        private readonly Channel<(int RoomId, int Duration)> _starts = Channel.CreateUnbounded<(int, int)>();
        public ObservedClock Clock { get; }
        public IConfigurationRoot Configuration { get; } = new ConfigurationBuilder().AddInMemoryCollection().Build();
        public ScheduleTaskService Service { get; }
        public Func<int, int?, CancellationToken, Task<bool>> OnStart { get; set; } = (_, _, _) => Task.FromResult(true);

        public Fixture(TestContext context, DateTimeOffset start, params ScheduledCaptureConfig[] tasks)
        {
            _context = context;
            Clock = new ObservedClock(start);
            for (var index = 0; index < tasks.Length; index++)
            {
                Configure(index, tasks[index]);
            }
            var manager = new Mock<ICaptureJobManager>(MockBehavior.Strict);
            manager.Setup(manager => manager.StartAsync(It.IsAny<int>(), It.IsAny<int?>(), It.IsAny<CancellationToken>()))
                .Returns((int roomId, int? duration, CancellationToken token) =>
                {
                    var seconds = duration ?? throw new AssertFailedException("Scheduled triggers must pass a duration.");
                    _starts.Writer.TryWrite((roomId, seconds));
                    return OnStart(roomId, duration, token);
                });
            Service = new ScheduleTaskService(NullLogger<ScheduleTaskService>.Instance,
                manager.Object, Configuration, Clock);
        }

        public void Configure(int index, ScheduledCaptureConfig task)
        {
            var prefix = $"Douyu:ScheduledCapture:Tasks:{index}:";
            Configuration[prefix + "RoomId"] = task.RoomId.ToString(CultureInfo.InvariantCulture);
            Configuration[prefix + "Duration"] = task.Duration.ToString(CultureInfo.InvariantCulture);
            Configuration[prefix + "StartTime"] = task.StartTime;
        }

        public async Task StartAsync()
        {
            await Service.StartAsync(_context.CancellationToken);
            await Clock.NextDelayAsync(_context.CancellationToken);
        }

        public async Task AdvanceAsync(TimeSpan duration)
        {
            Clock.Inner.Advance(duration);
            await Clock.NextDelayAsync(_context.CancellationToken);
        }

        public async Task<(int RoomId, int Duration)> NextStartAsync()
        {
            return await _starts.Reader.ReadAsync(_context.CancellationToken).AsTask()
                .WaitAsync(TestTimeout, _context.CancellationToken);
        }

        public List<(int RoomId, int Duration)> DrainStarts()
        {
            var starts = new List<(int, int)>();
            while (_starts.Reader.TryRead(out var start))
            {
                starts.Add(start);
            }
            return starts;
        }

        public async ValueTask DisposeAsync()
        {
            await Service.StopAsync(CancellationToken.None).WaitAsync(TestTimeout, _context.CancellationToken);
            Service.Dispose();
            if (Configuration is IDisposable disposable)
            {
                disposable.Dispose();
            }
        }
    }

    private sealed class ObservedClock(DateTimeOffset start) : TimeProvider
    {
        private readonly Channel<TimeSpan> _delays = Channel.CreateUnbounded<TimeSpan>();
        public FakeTimeProvider Inner { get; } = new(start);
        public override DateTimeOffset GetUtcNow() => Inner.GetUtcNow();
        public override TimeZoneInfo LocalTimeZone => Inner.LocalTimeZone;
        public override long GetTimestamp() => Inner.GetTimestamp();
        public override long TimestampFrequency => Inner.TimestampFrequency;

        public override ITimer CreateTimer(TimerCallback callback, object? state, TimeSpan dueTime, TimeSpan period)
        {
            var timer = Inner.CreateTimer(callback, state, dueTime, period);
            _delays.Writer.TryWrite(dueTime);
            return timer;
        }

        public async Task NextDelayAsync(CancellationToken cancellationToken)
        {
            await _delays.Reader.ReadAsync(cancellationToken).AsTask().WaitAsync(TestTimeout, cancellationToken);
        }
    }
}
