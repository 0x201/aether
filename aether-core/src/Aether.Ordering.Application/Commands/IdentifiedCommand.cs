namespace Aether.Ordering.Application.Commands;

public sealed record IdentifiedCommand<T, R>(T Command, Guid Id);