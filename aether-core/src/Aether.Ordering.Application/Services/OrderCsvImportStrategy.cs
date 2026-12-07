namespace Aether.Ordering.Application.Services;

public class OrderCsvImportStrategy(ILogger<OrderCsvImportStrategy> logger)
    : BaseOrderFileImportStrategy(logger, FileType.OrderCsv)
{
    protected override async Task<List<OrderDto>> PerformImportAsync(IFileImportContext context, CancellationToken cancellationToken = default)
    {
        await using var stream = new FileStream(context.InputPath, FileMode.Open, FileAccess.Read, FileShare.Read);
        var options = new CsvReaderOptions
        {
            HasHeader = true,
            FormatProvider = CultureInfo.InvariantCulture,
        };
        using var reader = new StreamReader(stream);
        using var csv = CsvReader.Create(reader, options);

        List<OrderDto> orders = [];
        await foreach (var order in csv.GetRecordsAsync<OrderDto>(cancellationToken))
        {
            orders.Add(order);
        }

        return orders;
    }
}
