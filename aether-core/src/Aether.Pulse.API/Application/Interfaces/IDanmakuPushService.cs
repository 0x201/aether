namespace Aether.Pulse.API.Application.Interfaces;

public interface IDanmakuPushService
{
    Task SubscribeAsync(int roomId, string connectionId, CancellationToken cancellationToken = default);
    Task UnsubscribeAsync(int roomId, string connectionId, CancellationToken cancellationToken = default);
    Task DisconnectAsync(string connectionId, CancellationToken cancellationToken = default);
}
