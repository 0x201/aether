using Aether.Pulse.API.Infrastructure;
using Aether.Pulse.API.Application.EventHandlers;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Aether.SharedKernel.Interceptors;

namespace Aether.Pulse.API;

public static class Extensions
{
    internal static void AddApplicationService(this IHostApplicationBuilder builder)
    {
        var services = builder.Services;

        builder.AddRabbitMqEventBus("eventbus")
            .AddEventBusSubscriptions();
        builder.AddRedisDistributedCache(connectionName: "redis");

        var connectionString = builder.Configuration.GetConnectionString("pulsedb");

        services.AddHttpContextAccessor();

        services.AddScoped<ISaveChangesInterceptor, AuditableEntityInterceptor>();

        services.AddDbContext<DyDanmakuDbContext>((sp, options) =>
        {
            options.AddInterceptors(sp.GetServices<ISaveChangesInterceptor>());
            options.UseNpgsql(connectionString, sqlBuilderOptions => { sqlBuilderOptions.EnableRetryOnFailure(5); });
        });

        builder.EnrichNpgsqlDbContext<DyDanmakuDbContext>();

        services.AddTransient<ICommandHandler<StartCaptureJobCommand, Result<RoomDto>>, StartCaptureJobHandler>();
        services.AddTransient<ICommandHandler<RetryCaptureJobCommand, Result>, RetryCaptureJobHandler>();
        services.AddTransient<ICommandHandler<StopCaptureJobCommand, bool>, StopCaptureJobHandler>();
        services.AddTransient<ICommandHandler<DeleteDanmakuCommand, bool>, DeleteDanmakuHandler>();
        services.AddTransient<ICommandHandler<DeleteRoomCommand, bool>, DeleteRoomHandler>();
        services.AddTransient<ICommandHandler<UpdateRoomCommand, Result<RoomDto>>, UpdateRoomHandler>();

        services.AddMigration<DyDanmakuDbContext, DyDanmakuDbContextSeed>();

        services.AddSingleton(TimeProvider.System);
        services.AddSingleton<ICaptureJobManager, CaptureJobManager>();
        services.AddSingleton<IDanmakuPushService, DanmakuPushService>();
        services.AddTransient<IDanmakuCaptureService, DanmakuCaptureService>();
        services.AddScoped<ICaptureJobRepository, CaptureJobRepository>();
        services.AddTransient<DyDanmakuClient>();
        services.AddHostedService(provider => (DanmakuPushService)provider.GetRequiredService<IDanmakuPushService>());
        services.AddHostedService(provider => (CaptureJobManager)provider.GetRequiredService<ICaptureJobManager>());
        services.AddHostedService<ScheduleTaskService>();

        services.AddScoped<IDanmakuQueries, DanmakuQueries>();
    }

    private static void AddEventBusSubscriptions(this IEventBusBuilder eventBus)
    {
        eventBus.AddSubscription<AnalyticsCompletedIntegrationEvent, AnalyticsCompletedEventHandler>();
    }
}
