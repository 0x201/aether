namespace DyDanmaku.API.Application.Commands;

public sealed record StartCaptureJobCommand(int RoomId, int Duration = 3600) : IRequest<Result<RoomDto>>;