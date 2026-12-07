namespace Aether.Pulse.API.Application.Interfaces;

public interface IDanmakuCaptureService
{
    Task PrepareAsync(int roomId, CancellationToken cancellationToken);
    Task CaptureAsync(int roomId, TimeSpan duration, CancellationToken cancellationToken);
}