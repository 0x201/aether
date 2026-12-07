
using Aether.Messaging.Abstractions.Events;

namespace Aether.Pulse.API.Application.IntegrationEvents.Events;

public record AnalyticsCompletedIntegrationEvent(
    int? roomId,
    string startDate,
    string endDate,
    string periodType,
    int frequenciesCount,
    string completedAt
) : IntegrationEvent;
