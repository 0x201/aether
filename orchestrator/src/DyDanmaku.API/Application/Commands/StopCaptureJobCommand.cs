namespace DyDanmaku.API.Application.Commands;

public sealed record StopCaptureJobCommand(int RoomId) : IRequest<bool>;