using System.Globalization;

namespace Aether.Pulse.API.Application.Services;

public class ScheduledCaptureConfig
{
    public int RoomId { get; set; }
    public int Duration { get; set; }
    public string StartTime { get; set; } = string.Empty;
}

public class ScheduleTaskService(
    ILogger<ScheduleTaskService> logger,
    ICaptureJobManager captureJobManager,
    IConfiguration configuration,
    TimeProvider timeProvider) : BackgroundService
{
    private const string ScheduledCaptureSection = "Douyu:ScheduledCapture:Tasks";
    private static readonly TimeSpan ConfigurationPollInterval = TimeSpan.FromHours(1);
    private static readonly TimeSpan MisfireGracePeriod = TimeSpan.FromMinutes(5);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var schedule = new Dictionary<(int RoomId, TimeOnly Time), ScheduledRun>();
        logger.ZLogInformation($"ScheduleTaskService started");
        try
        {
            while (!stoppingToken.IsCancellationRequested)
            {
                schedule = RefreshSchedule(schedule);
                foreach (var run in schedule.Values.OrderBy(run => run.NextRun))
                {
                    stoppingToken.ThrowIfCancellationRequested();
                    var now = timeProvider.GetUtcNow();
                    if (run.NextRun > now)
                    {
                        break;
                    }

                    var due = run.NextRun;
                    var nextDate = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(due, timeProvider.LocalTimeZone).DateTime).AddDays(1);
                    run.NextRun = FindNextRun(run.Time, now, nextDate);
                    if (now - due > MisfireGracePeriod)
                    {
                        logger.ZLogWarning($"Missed scheduled capture for room [{run.Config.RoomId}] at [{due}]; skipped");
                        continue;
                    }

                    try
                    {
                        var started = await captureJobManager.StartAsync(run.Config.RoomId, run.Config.Duration, stoppingToken);
                        if (started)
                        {
                            logger.ZLogInformation($"Started scheduled capture for room [{run.Config.RoomId}] at [{due}], duration [{run.Config.Duration}]s");
                        }
                        else
                        {
                            logger.ZLogInformation($"Skipped scheduled capture for room [{run.Config.RoomId}] at [{due}]; a job is already active");
                        }
                    }
                    catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                    {
                        throw;
                    }
                    catch (Exception ex)
                    {
                        logger.ZLogError($"Scheduled capture for room [{run.Config.RoomId}] at [{due}] failed. Exception: {ex}");
                    }
                }

                var delay = ConfigurationPollInterval;
                var currentTime = timeProvider.GetUtcNow();
                foreach (var run in schedule.Values)
                {
                    var remaining = run.NextRun - currentTime;
                    if (remaining < delay)
                    {
                        delay = remaining;
                    }
                }
                await Task.Delay(delay < TimeSpan.Zero ? TimeSpan.Zero : delay, timeProvider, stoppingToken);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {

        }
        catch (Exception ex)
        {
            logger.ZLogError($"ScheduleTaskService failed. Exception: {ex}");
            throw;
        }
        finally
        {
            logger.ZLogInformation($"ScheduleTaskService stopped");
        }
    }

    private Dictionary<(int RoomId, TimeOnly Time), ScheduledRun> RefreshSchedule(
        Dictionary<(int RoomId, TimeOnly Time), ScheduledRun> previous)
    {
        var tasks = configuration.GetSection(ScheduledCaptureSection).Get<ScheduledCaptureConfig[]>() ?? [];
        var refreshed = new Dictionary<(int RoomId, TimeOnly Time), ScheduledRun>();
        var now = timeProvider.GetUtcNow();
        for (var index = 0; index < tasks.Length; index++)
        {
            var task = tasks[index];
            if (task.RoomId <= 0 
                || task.Duration <= 0 
                || !TimeOnly.TryParseExact(task.StartTime, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out var time)
                || !string.Equals(task.StartTime, time.ToString("HH:mm", CultureInfo.InvariantCulture), StringComparison.Ordinal))
            {
                throw new InvalidOperationException(
                    $"Scheduled capture at index {index} requires positive RoomId and Duration and StartTime in HH:mm format");
            }

            var key = (task.RoomId, time);
            var run = previous.TryGetValue(key, out var existing)
                ? existing
                : new ScheduledRun(task, time, FindNextRun(time, now));
            run.Config = task;
            if (!refreshed.TryAdd(key, run))
            {
                throw new InvalidOperationException($"Duplicate scheduled for romm {task.RoomId} at {task.StartTime}");
            }
        }
        return refreshed;
    }

    private DateTimeOffset FindNextRun(TimeOnly time, DateTimeOffset now, DateOnly? minimumDate = null)
    {
        var zone = timeProvider.LocalTimeZone;
        var date = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(now, zone).DateTime);
        if (minimumDate is { } minimum && minimum > date)
        {
            date = minimum;
        }
        while (true)
        {
            var localTime = date.ToDateTime(time, DateTimeKind.Unspecified);
            if (!zone.IsInvalidTime(localTime))
            {
                var offset = zone.IsAmbiguousTime(localTime)
                    ? zone.GetAmbiguousTimeOffsets(localTime).Max()
                    : zone.GetUtcOffset(localTime);
                var due = new DateTimeOffset(localTime, offset).ToUniversalTime();
                if (due >= now)
                {
                    return due;
                }
            }
            date = date.AddDays(1);
        }
    }

    private sealed class ScheduledRun(ScheduledCaptureConfig Config, TimeOnly Time, DateTimeOffset NextRun)
    {
        public ScheduledCaptureConfig Config { get; set; } = Config;
        public TimeOnly Time { get; set; } = Time;
        public DateTimeOffset NextRun { get; set; } = NextRun;
    }
}
