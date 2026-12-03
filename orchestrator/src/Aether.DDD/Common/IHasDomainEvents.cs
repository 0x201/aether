namespace Aether.DDD.Common;

public interface IHasDomainEvents
{
    IReadOnlyCollection<IDomainEvent> DomainEvents
    {
        get;
    }

    void ClearDomainEvents();
}
