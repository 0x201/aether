namespace Aether.Domain.BuildingBlocks.Common;
public interface IAuditable
{
    DateTimeOffset CreatedAt
    {
        get; set;
    }

    string CreatedBy
    {
        get; set;
    }

    DateTimeOffset LastModifiedAt
    {
        get; set;
    }

    string LastModifiedBy
    {
        get; set;
    }
}
