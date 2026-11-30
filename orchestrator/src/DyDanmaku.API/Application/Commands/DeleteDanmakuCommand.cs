namespace DyDanmaku.API.Application.Commands;

public sealed record DeleteDanmakuCommand(int Id) : IRequest<bool>;