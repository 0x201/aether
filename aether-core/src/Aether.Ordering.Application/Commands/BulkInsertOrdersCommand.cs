namespace Aether.Ordering.Application.Commands;

public sealed record BulkInsertOrdersCommand(List<CreateOrderCommand> OrdersToInsert);