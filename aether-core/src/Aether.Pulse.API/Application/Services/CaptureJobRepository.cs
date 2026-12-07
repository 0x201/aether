namespace Aether.Pulse.API.Application.Services;

public class CaptureJobRepository(
    DyDanmakuDbContext dbContext,
    TimeProvider timeProvider) : ICaptureJobRepository
{
    public async Task<CaptureJob?> CreateJobAsync(int roomId, int duration, CancellationToken cancellationToken = default)
    {
        var activeJob = await GetActiveJobByRoomIdAsync(roomId, cancellationToken);

        if (activeJob is not null)
        {
            return null;
        }

        var jobToAdd = new CaptureJob
        {
            RoomId = roomId,
            Status = JobStatus.Running.ToString(),
            StartTime = timeProvider.GetUtcNow(),
            Duration = duration,
            CreatedAt = timeProvider.GetUtcNow()
        };

        var entry = await dbContext.CaptureJobs.AddAsync(jobToAdd, cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);

        return entry.Entity;
    }

    public async Task UpdateJobStatusAsync(int jobId, JobStatus status, CancellationToken cancellationToken = default,
        string? failureReason = null)
    {
        var activeJob = await dbContext.CaptureJobs
            .SingleAsync(j => j.Id == jobId, cancellationToken);

        activeJob.Status = status.ToString();
        activeJob.EndTime = status == JobStatus.Stopping ? null : timeProvider.GetUtcNow();
        activeJob.FailureReason = failureReason;

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task<List<CaptureJob>> GetUnfinishedJobsAsync(CancellationToken cancellationToken = default)
    {
        return await dbContext.CaptureJobs
            .AsNoTracking()
            .Where(j => j.Status == JobStatus.Running.ToString() || j.Status == JobStatus.Stopping.ToString())
            .OrderBy(j => j.Id)
            .ToListAsync(cancellationToken);
    }

    public async Task<CaptureJob?> GetActiveJobByRoomIdAsync(int roomId, CancellationToken cancellationToken = default)
    {
        return await dbContext.CaptureJobs
            .AsNoTracking()
            .FirstOrDefaultAsync(j => j.RoomId == roomId &&
                (j.Status == JobStatus.Running.ToString() || j.Status == JobStatus.Stopping.ToString()), cancellationToken);
    }

    public async Task<Room?> GetRoomByIdAsync(int roomId, CancellationToken cancellationToken = default)
    {
        return await dbContext.Rooms
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.RoomId == roomId, cancellationToken);
    }

    public async Task<CaptureJob?> GetJobByIdAsync(int jobId, CancellationToken cancellationToken = default)
    {
        return await dbContext.CaptureJobs.AsNoTracking().SingleOrDefaultAsync(j => j.Id == jobId, cancellationToken);
    }
}
