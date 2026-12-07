namespace Aether.Pulse.API.Application.Commands;

public sealed class DeleteRoomHandler(DyDanmakuDbContext dbContext)
: ICommandHandler<DeleteRoomCommand, bool>
{
    public async Task<bool> Handle(DeleteRoomCommand request, CancellationToken cancellationToken)
    {
        var room = await dbContext.Rooms.FindAsync([request.Id], cancellationToken);
        if (room is null)
        {
            return false;
        }

        dbContext.Rooms.Remove(room);
        await dbContext.SaveChangesAsync(cancellationToken);
        return true;
    }
}