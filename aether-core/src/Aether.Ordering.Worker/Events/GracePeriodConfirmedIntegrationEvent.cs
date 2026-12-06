namespace Aether.Ordering.Worker.Events;

public record GracePeriodConfirmedIntegrationEvent(int OrderId) : IntegrationEvent
{
    public int OrderId
    {
        get;
    } = OrderId;
}
