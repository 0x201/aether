namespace Aether.Ordering.Application.Common.Behaviors;
public class UnhandledExceptionBehavior<TRequest, TResponse>(
    ICommandHandler<TRequest, TResponse> inner,
    ILogger<TRequest> logger) : ICommandHandler<TRequest, TResponse> where TRequest : notnull
{
    public async Task<TResponse> Handle(TRequest request, CancellationToken cancellationToken)
    {
        try
        {
            return await inner.Handle(request, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
        {
            var requestName = typeof(TRequest).Name;

            logger.ZLogError(ex, $"CleanArchitecture Request: Unhandled Exception for Request {requestName:@request}");

            throw;
        }
    }
}