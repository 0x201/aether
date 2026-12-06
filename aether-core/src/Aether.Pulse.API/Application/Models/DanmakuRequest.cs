namespace Aether.Pulse.API.Application.Models;

public record DanmakuRequest : PaginationRequest, ISortedRequest, ITimeRangeRequest
{
    public int? RoomId { get; set; }
    public string? Sorter { get; set; }
    public string? UserName { get; set; }
    public string? Content { get; set; }

    public DateTimeOffset? StartTime { get; set; }
    public DateTimeOffset? EndTime { get; set; }
}


public record CaptureJobRequest : PaginationRequest, ISortedRequest, ITimeRangeRequest
{
    public int? RoomId { get; set; }
    public string? Sorter { get; set; }
    public string?  Status { get; set; }

    public DateTimeOffset? StartTime { get; set; }
    public DateTimeOffset? EndTime { get; set; }
}


public record RoomRequest : PaginationRequest, ISortedRequest
{
    public string? RoomName { get; set; }
    public int? RoomId { get; set; }
    public string? Sorter { get; set; }
}

public record DanmakuAnalysisRequest
{
    public int? TopN { get; set; } = 20;
    public DateTimeOffset? StartTime { get; set; }
    public DateTimeOffset? EndTime { get; set; }
    public int? RoomId { get; set; }
}