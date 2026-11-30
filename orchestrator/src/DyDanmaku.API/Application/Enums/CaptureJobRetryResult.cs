namespace DyDanmaku.API.Application.Enums;

public enum CaptureJobRetryResult
{
    Started,
    NotFound,
    NotFailed,
    RoomBusy
}