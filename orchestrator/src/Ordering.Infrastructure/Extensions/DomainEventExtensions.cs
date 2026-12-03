namespace Aether.Ordering.Infrastructure.Extensions;

static class DomainEventExtensions
{
    public static async Task DispatchDomainEventsAsync(this IDomainEventDispatcher dispatcher, OrderingDbContext context, CancellationToken cancellationToken)
    {
        var domainEntries = context.ChangeTracker
            .Entries<IHasDomainEvents>()
            .Where(x => x.Entity.DomainEvents.Count > 0)
            .ToList();

        var domainEvents = domainEntries
            .SelectMany(x => x.Entity.DomainEvents)
            .ToList();

        domainEntries
            .ForEach(entity => entity.Entity.ClearDomainEvents());

        foreach (var domainEvent in domainEvents)
        {
            await dispatcher.DispatchAsync(domainEvent, cancellationToken);
        }
    }
}
