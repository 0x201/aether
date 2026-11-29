namespace Aether.Ordering.Application.Mappings;

[CsvRecordMap(typeof(OrderDto))]
public partial class OrderMapping
{
    [CsvColumn(nameof(OrderDto.ordernumber))]
    public int ordernumber { get; init; }

    [CsvColumn(nameof(OrderDto.date))]
    public DateTime date { get; init; }

    [CsvColumn(nameof(OrderDto.status))]
    public string status { get; init; } = string.Empty;

    [CsvColumn(nameof(OrderDto.quantity))]
    public int quantity { get; init; }

    [CsvColumn(nameof(total))]
    public decimal total { get; init; }

    [CsvColumn(nameof(OrderDto.username))]
    public string username { get; init; } = string.Empty;

}
