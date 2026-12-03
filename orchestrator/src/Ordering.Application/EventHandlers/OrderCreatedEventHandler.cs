namespace Aether.Ordering.Application.EventHandlers;
public class OrderCreatedEventHandler(ILogger<OrderCreatedEventHandler> logger) : IDomainEventHandler<OrderCreatedDomainEvent>
{
    public Task Handle(OrderCreatedDomainEvent notification, CancellationToken cancellationToken)
    {
        logger.ZLogInformation($"MC Domain Event: {notification.GetType().Name}");

        return Task.CompletedTask;
    }
}
