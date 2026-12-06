namespace Aether.Ordering.Application.Commands;

public sealed record ExportOrderCommand(IFileExportContext<OrderDto> ExportContext);
