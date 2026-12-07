namespace Aether.Pulse.API.Application.Commands;

public sealed class UpdateRoomHandler(DyDanmakuDbContext dbContext)
: ICommandHandler<UpdateRoomCommand, Result<RoomDto>>
{
    public async Task<Result<RoomDto>> Handle(UpdateRoomCommand request, CancellationToken cancellationToken)
    {
        var room = await dbContext.Rooms.FindAsync([request.Id], cancellationToken);
        if (room is null)
        {
            return Result<RoomDto>.Failure(HttpStatusCode.NotFound, "Room not found", null);
        }

        var roomIdExists = await dbContext.Rooms.AnyAsync(room => room.RoomId == request.RoomId && room.Id != request.Id, cancellationToken);

        if (roomIdExists)
        {
            return Result<RoomDto>.Failure(HttpStatusCode.Conflict, "Room ID already exists", null);
        }

        room.RoomId = request.RoomId;
        room.RoomName = request.RoomName.Trim();

        await dbContext.SaveChangesAsync(cancellationToken);
        return Result<RoomDto>.Success(RoomMapping.MapToDto(room), "Room updated");
    }
}