using System.ComponentModel.DataAnnotations.Schema;


namespace Aether.Domain.BuildingBlocks.Common;

public interface IHasId<TKey>
{
    TKey Id { get; set; }
}

public abstract class Entity<TKey> : IHasDomainEvents, IHasId<TKey>
{
    public TKey Id
    {
        get;
        set;
    }

    private readonly List<IDomainEvent> _domainEvents = [];

    [NotMapped]
    public IReadOnlyCollection<IDomainEvent> DomainEvents => _domainEvents.AsReadOnly();


    public void AddDomainEvent(IDomainEvent domainEvent)
    {
        _domainEvents.Add(domainEvent);
    }

    public void RemoveDomainEvent(IDomainEvent domainEvent)
    {
        _domainEvents?.Remove(domainEvent);
    }

    public void ClearDomainEvents()
    {
        _domainEvents.Clear();
    }
}
