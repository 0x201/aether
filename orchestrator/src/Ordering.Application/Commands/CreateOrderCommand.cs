namespace Aether.Ordering.Application.Commands;

public sealed record CreateOrderCommand(
    OrderStatus OrderStatus,
    decimal Total,
    int Quantity,
    string CustomerName,
    DateTime OrderDate);