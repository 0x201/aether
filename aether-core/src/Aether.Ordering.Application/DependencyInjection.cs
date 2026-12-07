using System.Reflection;

using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

using Aether.Ordering.Application.Common.Behaviors;

using Aether.Ordering.Application.Commands;

using Aether.Ordering.Application.EventHandlers;

namespace Aether.Ordering.Application;

public static class DependencyInjection
{
    public static void AddOrderingApplicationServices(this IHostApplicationBuilder builder)
    {
        builder.Services.AddValidatorsFromAssembly(Assembly.GetExecutingAssembly());

        AddCommandHandler<CreateOrderCommand, bool, CreateOrderCommandHandler>(builder.Services);
        builder.Services.AddTransient<IDomainEventHandler<OrderCreatedDomainEvent>, OrderCreatedEventHandler>();
    }

    private static void AddCommandHandler<TCommand, TResult, THandler>(IServiceCollection services)
        where TCommand : notnull
        where THandler : class, ICommandHandler<TCommand, TResult>
    {
        services.AddTransient<THandler>();
        services.AddTransient<ICommandHandler<TCommand, TResult>>(provider =>
        {
            var validation = new ValidationBehavior<TCommand, TResult>(
                provider.GetRequiredService<THandler>(), provider.GetServices<IValidator<TCommand>>()
            );
            return new UnhandledExceptionBehavior<TCommand, TResult>(
                validation, provider.GetRequiredService<ILogger<TCommand>>()
            );
        });
    }
}
