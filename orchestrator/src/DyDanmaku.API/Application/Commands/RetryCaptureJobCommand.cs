namespace DyDanmaku.API.Application.Commands;

public sealed record RetryCaptureJobCommand(int JobId) : IRequest<Result>;