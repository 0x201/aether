namespace DyDanmaku.API.Apis;

public class DanmakuServices(
    IDanmakuQueries queries,
    ILogger<DanmakuServices> logger)
{
    public IDanmakuQueries Queries { get; set; } = queries;
    public ILogger<DanmakuServices> Logger { get; set; } = logger;

}
