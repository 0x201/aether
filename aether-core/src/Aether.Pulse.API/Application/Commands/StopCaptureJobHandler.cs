namespace Aether.Pulse.API.Application.Commands;

public class StopCaptureJobHandler(ICaptureJobManager jobManager) : ICommandHandler<StopCaptureJobCommand, bool>
{
    public async Task<bool> Handle(StopCaptureJobCommand request, CancellationToken cancellationToken)
    {
        return await jobManager.StopAsync(request.RoomId, cancellationToken);
    }
}
