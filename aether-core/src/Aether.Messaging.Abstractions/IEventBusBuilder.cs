using Microsoft.Extensions.DependencyInjection;

namespace Aether.Messaging.Abstractions;

public interface IEventBusBuilder
{
    public IServiceCollection Services
    {
        get;
    }
}