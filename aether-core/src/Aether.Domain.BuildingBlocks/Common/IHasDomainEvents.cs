namespace Aether.Domain.BuildingBlocks.Common;

public interface IHasDomainEvents
{
    IReadOnlyCollection<IDomainEvent> DomainEvents
    {
        get;
    }

    void ClearDomainEvents();
}
