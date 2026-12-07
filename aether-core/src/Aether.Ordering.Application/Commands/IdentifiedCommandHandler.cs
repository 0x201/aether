using Aether.Messaging.Abstractions.Extensions;
using Aether.Ordering.Infrastructure.Idempotency;

namespace Aether.Ordering.Application.Commands;

public abstract class IdentifiedCommandHandler<T, R> : ICommandHandler<IdentifiedCommand<T, R>, R>
    where T : notnull
{
    private readonly ICommandHandler<T, R> _inner;
    private readonly IRequestManager _requestManager;
    private readonly ILogger<IdentifiedCommandHandler<T, R>> _logger;

    public IdentifiedCommandHandler(
        ICommandHandler<T, R> inner,
        IRequestManager requestManager,
        ILogger<IdentifiedCommandHandler<T, R>> logger)
    {
        ArgumentNullException.ThrowIfNull(logger);
        _inner = inner;
        _requestManager = requestManager;
        _logger = logger;
    }

    protected abstract R CreateResultForDuplicateRequest();

    public async Task<R> Handle(IdentifiedCommand<T, R> request, CancellationToken cancellationToken)
    {
        var alreadyExists = await _requestManager.ExistsAsync(request.Id);
        if (alreadyExists)
        {
            return CreateResultForDuplicateRequest();
        }
        else
        {
            await _requestManager.CreateRequestForCommandAsync<T>(request.Id);

            try
            {
                var command = request.Command;
                var commandName = command.GetGenericTypeName();
                var idProperty = string.Empty;
                var commandId = string.Empty;

                switch (command)
                {
                    case CreateOrderCommand createOrderCommand:
                        idProperty = nameof(createOrderCommand.CustomerName);
                        commandId = createOrderCommand.CustomerName;
                        break;
                    default:
                        idProperty = "Id?";
                        commandId = "n/a";
                        break;
                }

                _logger.ZLogInformation($"Executing command: {commandName:@CommandName} - {idProperty:@IdProperty}: {commandId:@CommandId}");

                var result = await _inner.Handle(command, cancellationToken);

                _logger.ZLogInformation($"Command result: {result:@Result} - {commandName:@CommandName} - {idProperty:@IdProperty}: {commandId:@CommandId}");

                return result;
            }
            catch (Exception ex) when (ex is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
            {
                _logger.ZLogError(ex, $"Identified command {typeof(T).Name:@CommandName} failed for request {request.Id:@RequestId}");
                throw;
            }
        }
    }
}
