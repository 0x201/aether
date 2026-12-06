namespace Aether.Ordering.Application.Services;

public class OrderCsvExportStrategy(ILogger<OrderCsvExportStrategy> logger)
    : BaseOrderFileExportStrategy<OrderDto>(logger, FileType.OrderCsv)
{
    protected override async Task PerformExportAsync(IFileExportContext<OrderDto> context, CancellationToken cancellationToken = default)
    {
        await using var stream = new FileStream(context.OutputPath, FileMode.Create, FileAccess.Write, FileShare.Read);
        await using var writer = new StreamWriter(stream);
        var options = new CsvWriterOptions
        {
            FormatProvider = CultureInfo.InvariantCulture,
        };
        await using var csv = CsvWriter.Create(writer, options);

        await csv.WriteRecordsAsync(context.DataToExport, cancellationToken);
    }
}
