namespace Aether.Pulse.API.Application.Interfaces;

public interface ICaptureJobManager
{
    Task<bool> StartAsync(int roomId, int? duration, CancellationToken cancellationToken = default);
    Task<CaptureJobRetryResult> RetryAsync(int jobId, CancellationToken cancellationToken = default);
    Task<bool> StopAsync(int roomId, CancellationToken cancellationToken = default);
}