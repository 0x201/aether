using Aether.Ordering.Domain.Events;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace Aether.Ordering.Infrastructure;

public sealed class OrderingDomainEventDispatcher(
    IServiceProvider serviceProvider,
    ILogger<OrderingDomainEventDispatcher> logger) : IDomainEventDispatcher
{
    public Task DispatchAsync(IDomainEvent domainEvent, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        return domainEvent switch
        {
            BuyerAndPaymentMethodVerifiedDomainEvent notification => DispatchToHandlersAsync(notification, cancellationToken),
            OrderCancelledDomainEvent notification => DispatchToHandlersAsync(notification, cancellationToken),
            OrderCreatedDomainEvent notification => DispatchToHandlersAsync(notification, cancellationToken),
            OrderShippedDomainEvent notification => DispatchToHandlersAsync(notification, cancellationToken),
            OrderStartedDomainEvent notification => DispatchToHandlersAsync(notification, cancellationToken),
            OrderStatusChangedToAwaitingValidationDomainEvent notification => DispatchToHandlersAsync(notification, cancellationToken),
            OrderStatusChangedToPaidDomainEvent notification => DispatchToHandlersAsync(notification, cancellationToken),
            OrderStatusChangedToStockConfirmedDomainEvent notification => DispatchToHandlersAsync(notification, cancellationToken),
            _ => UnsupportedEvent(domainEvent)
        };
    }

    private async Task DispatchToHandlersAsync<TEvent>(TEvent domainEvent, CancellationToken cancellationToken)
        where TEvent : IDomainEvent
    {
        var handlers = serviceProvider.GetServices<IDomainEventHandler<TEvent>>().ToArray();
        if (handlers.Length == 0)
        {
            logger.ZLogDebug($"No subscribers for domain event {typeof(TEvent).Name}");
        }

        foreach (var handler in handlers)
        {
            await handler.Handle(domainEvent, cancellationToken);
        }
    }

    private Task UnsupportedEvent(IDomainEvent domainEvent)
    {
        logger.ZLogError($"Unsupported domain event {domainEvent.GetType().Name}");
        throw new InvalidOperationException($"Unsupported domain event: {domainEvent.GetType().Name}");
    }
}
