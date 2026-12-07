using System.Diagnostics;

namespace Aether.Ordering.Application.Common.Behaviors;

public class PerformanceBehavior<TRequest, TResponse>(
    ICommandHandler<TRequest, TResponse> inner,
    ILogger<TRequest> logger,
    IUser user,
    IIdentityService identityService) : ICommandHandler<TRequest, TResponse> where TRequest : notnull
{
    public async Task<TResponse> Handle(TRequest request, CancellationToken cancellationToken)
    {
        var timer = Stopwatch.StartNew();

        var response = await inner.Handle(request, cancellationToken);

        timer.Stop();

        var elapsedMilliseconds = timer.ElapsedMilliseconds;

        if (elapsedMilliseconds > 500)
        {
            var requestName = typeof(TRequest).Name;
            var userId = user.Id ?? string.Empty;
            var userName = string.Empty;

            if (!string.IsNullOrEmpty(userId))
            {
                userName = await identityService.GetUserNameAsync(userId);
            }

            logger.ZLogWarning($"CleanArchitecture Long Running Request: {requestName:@Name} ({elapsedMilliseconds:@ElapsedMilliseconds} milliseconds) {userId:@userId} {userName:@userName}");
        }

        return response;
    }
}
