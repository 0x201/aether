namespace Aether.Pulse.API.Apis;

public class DanmakuServices(
    [FromServices] IDanmakuQueries queries,
    [FromServices] ILogger<DanmakuServices> logger)
{
    public IDanmakuQueries Queries { get; set; } = queries;
    public ILogger<DanmakuServices> Logger { get; set; } = logger;

}
