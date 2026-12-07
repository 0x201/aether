namespace Aether.Pulse.API.Application.Interfaces;

public interface ICaptureJobRepository
{
    Task<CaptureJob?> CreateJobAsync(int roomId, int duration, CancellationToken cancellationToken = default);

    Task UpdateJobStatusAsync(int jobId, JobStatus status, CancellationToken cancellationToken = default, string? failureReason = null);

    Task<List<CaptureJob>> GetUnfinishedJobsAsync(CancellationToken cancellationToken = default);

    Task<CaptureJob?> GetJobByIdAsync(int jobId, CancellationToken cancellationToken = default);
    
    Task<CaptureJob?> GetActiveJobByRoomIdAsync(int roomId, CancellationToken cancellationToken = default);

    Task<Room?> GetRoomByIdAsync(int roomId, CancellationToken cancellationToken = default);

}
