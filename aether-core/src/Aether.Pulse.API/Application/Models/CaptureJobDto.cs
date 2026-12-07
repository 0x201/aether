namespace Aether.Pulse.API.Application.Models;

public record CaptureJobDto(
    int Id,
    int RoomId,
    int Duration,
    string Status,
    string StartTime,
    string? EndTime,
    string CreatedAt,
    string? RoomName = null,
    string? FailureReason = null
);