public class OrderService(
    IOrderQueries queries,
    IIdentityService identityService,
    ILogger<OrderService> logger)
{
    public IOrderQueries Queries { get; } = queries;
    public IIdentityService IdentityService { get; } = identityService;
    public ILogger<OrderService> Logger { get; } = logger;
}
