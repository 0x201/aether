using System.Threading.Channels;

using DyDanmaku.API.Application.Hubs;
using DyDanmaku.API.Application.Interfaces;
using DyDanmaku.API.Application.Services;
using DyDanmaku.Domain.Entity;
using DyDanmaku.Infrastructure;

using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Time.Testing;

using Moq;


namespace DyDanmaku.API.Tests;

[TestClass]
public class DanmakuPushServiceTests(TestContext testContext)
{
    private static readonly TimeSpan Timeout = TimeSpan.FromSeconds(10);

    [TestMethod]
    public async Task UnsubscribeAsync_DuplicateJoinAndUnknownLeave_DoesNotLeakOrDecrementAnotherSubscriber()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        await fixture.Service.SubscribeAsync(1, "first", testContext.CancellationToken);
        await fixture.Service.SubscribeAsync(1, "first", testContext.CancellationToken);
        await fixture.Service.UnsubscribeAsync(1, "unknown", testContext.CancellationToken);
        fixture.Clock.Advance(TimeSpan.FromSeconds(2));
        Assert.AreEqual("Room_1", await fixture.NextPushAsync());

        await fixture.Service.UnsubscribeAsync(1, "first", testContext.CancellationToken);
        fixture.Clock.Advance(TimeSpan.FromSeconds(4));
        Assert.IsEmpty(fixture.DrainPushes());
    }

    [TestMethod]
    public async Task UnsubscribeAsync_OtherSubscriberRemains_KeepsRoomLoopRunning()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        await fixture.Service.SubscribeAsync(1, "first", testContext.CancellationToken);
        await fixture.Service.SubscribeAsync(1, "second", testContext.CancellationToken);
        await fixture.Service.UnsubscribeAsync(1, "first", testContext.CancellationToken);
        fixture.Clock.Advance(TimeSpan.FromSeconds(2));
        Assert.AreEqual("Room_1", await fixture.NextPushAsync());
        await fixture.Service.UnsubscribeAsync(1, "second", testContext.CancellationToken);
        fixture.Clock.Advance(TimeSpan.FromSeconds(4));
        Assert.IsEmpty(fixture.DrainPushes());
    }

    [TestMethod]
    public async Task UnsubscribeAsync_LastSubscriber_WaitsForSendAndScopeCleanupBeforeRestart()
    {
        var releaseSend = Signal();
        var releaseScope = Signal();
        await using var fixture = await Fixture.CreateAsync(testContext);
        fixture.ScopeGate = releaseScope.Task;
        fixture.Send = async token =>
        {
            try
            {
                await Task.Delay(System.Threading.Timeout.InfiniteTimeSpan, token);
            }
            finally
            {
                fixture.SendCleanup.TrySetResult();
                await releaseSend.Task;
            }
        };
        try
        {
            await fixture.Service.SubscribeAsync(1, "first", testContext.CancellationToken);
            fixture.Clock.Advance(TimeSpan.FromSeconds(2));
            await fixture.NextPushAsync();
            var stopping = fixture.Service.UnsubscribeAsync(1, "first", testContext.CancellationToken);
            await fixture.SendCleanup.Task.WaitAsync(Timeout, testContext.CancellationToken);
            var restarting = fixture.Service.SubscribeAsync(1, "second", testContext.CancellationToken);
            var disconnecting = fixture.Service.DisconnectAsync("first", testContext.CancellationToken);
            Assert.IsFalse(stopping.IsCompleted);
            Assert.IsFalse(restarting.IsCompleted);
            Assert.IsFalse(disconnecting.IsCompleted);

            releaseSend.SetResult();
            await fixture.ScopeCleanup.Task.WaitAsync(Timeout, testContext.CancellationToken);
            Assert.IsFalse(stopping.IsCompleted);
            releaseScope.SetResult();
            await Task.WhenAll(stopping, disconnecting, restarting).WaitAsync(Timeout, testContext.CancellationToken);
            fixture.Send = _ => Task.CompletedTask;
            fixture.Clock.Advance(TimeSpan.FromSeconds(2));
            Assert.AreEqual("Room_1", await fixture.NextPushAsync());
        }
        finally
        {
            releaseSend.TrySetResult();
            releaseScope.TrySetResult();
        }
    }

    [TestMethod]
    public async Task DisconnectAsync_ConnectionJoinedMultipleRooms_StopsAllItsRooms()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        await fixture.Service.SubscribeAsync(1, "connection", testContext.CancellationToken);
        await fixture.Service.SubscribeAsync(2, "connection", testContext.CancellationToken);
        await fixture.Service.DisconnectAsync("connection", testContext.CancellationToken);
        fixture.Clock.Advance(TimeSpan.FromSeconds(4));
        Assert.IsEmpty(fixture.DrainPushes());
    }

    [TestMethod]
    public async Task StopAsync_CallerCancelsWait_CleanupContinuesAndRejectsNewSubscriptions()
    {
        var release = Signal();
        await using var fixture = await Fixture.CreateAsync(testContext);
        fixture.Send = async token =>
        {
            try
            {
                await Task.Delay(System.Threading.Timeout.InfiniteTimeSpan, token);
            }
            finally
            {
                fixture.SendCleanup.TrySetResult();
                await release.Task;
            }
        };
        using var cancellation = CancellationTokenSource.CreateLinkedTokenSource(testContext.CancellationToken);
        try
        {
            await fixture.Service.SubscribeAsync(1, "connection", testContext.CancellationToken);
            fixture.Clock.Advance(TimeSpan.FromSeconds(2));
            await fixture.NextPushAsync();
            var stopping = fixture.Service.StopAsync(cancellation.Token);
            await fixture.SendCleanup.Task.WaitAsync(Timeout, testContext.CancellationToken);
            await cancellation.CancelAsync();
            await Assert.ThrowsAsync<OperationCanceledException>(() => stopping);
            await Assert.ThrowsAsync<ObjectDisposedException>(() =>
                fixture.Service.SubscribeAsync(2, "new", testContext.CancellationToken));
            release.SetResult();
            await fixture.Service.StopAsync(testContext.CancellationToken).WaitAsync(Timeout, testContext.CancellationToken);
            fixture.Clock.Advance(TimeSpan.FromSeconds(4));
            Assert.IsEmpty(fixture.DrainPushes());
        }
        finally
        {
            release.TrySetResult();
        }
    }

    [TestMethod]
    public async Task RunPeriodicPushAsync_SendFails_RetriesWithoutAdvancingCursor()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        fixture.Send = _ => Task.FromException(new IOException("Transient send failure."));
        await fixture.Service.SubscribeAsync(1, "connection", testContext.CancellationToken);
        fixture.Clock.Advance(TimeSpan.FromSeconds(2));
        await fixture.NextPushAsync();
        await fixture.ScopeCleanup.Task.WaitAsync(Timeout, testContext.CancellationToken);
        fixture.Send = _ => Task.CompletedTask;
        fixture.Clock.Advance(TimeSpan.FromSeconds(2));
        Assert.AreEqual("Room_1", await fixture.NextPushAsync());
    }

    [TestMethod]
    public async Task StopAsync_MultipleRooms_CancelsAllBeforeWaitingForCleanup()
    {
        var release = Signal();
        var cancelled = Channel.CreateUnbounded<CancellationToken>();
        await using var fixture = await Fixture.CreateAsync(testContext);
        fixture.Send = async token =>
        {
            try
            {
                await Task.Delay(System.Threading.Timeout.InfiniteTimeSpan, token);
            }
            finally
            {
                cancelled.Writer.TryWrite(token);
                await release.Task;
            }
        };
        try
        {
            await fixture.Service.SubscribeAsync(1, "connection", testContext.CancellationToken);
            await fixture.Service.SubscribeAsync(2, "connection", testContext.CancellationToken);
            fixture.Clock.Advance(TimeSpan.FromSeconds(2));
            await fixture.NextPushAsync();
            await fixture.NextPushAsync();
            var stopping = fixture.Service.StopAsync(testContext.CancellationToken);
            var first = await cancelled.Reader.ReadAsync(testContext.CancellationToken).AsTask()
                .WaitAsync(Timeout, testContext.CancellationToken);
            var second = await cancelled.Reader.ReadAsync(testContext.CancellationToken).AsTask()
                .WaitAsync(Timeout, testContext.CancellationToken);
            Assert.AreNotEqual(first, second);
            Assert.IsFalse(stopping.IsCompleted);
            release.SetResult();
            await stopping.WaitAsync(Timeout, testContext.CancellationToken);
            fixture.Clock.Advance(TimeSpan.FromSeconds(4));
            Assert.IsEmpty(fixture.DrainPushes());
        }
        finally
        {
            release.TrySetResult();
        }
    }

    [TestMethod]
    public async Task Dispose_SynchronousHostDisposal_RequestsCancellationAndSupportsAsyncJoining()
    {
        var release = Signal();
        await using var fixture = await Fixture.CreateAsync(testContext);
        fixture.Send = async token =>
        {
            try
            {
                await Task.Delay(System.Threading.Timeout.InfiniteTimeSpan, token);
            }
            finally
            {
                fixture.SendCleanup.TrySetResult();
                await release.Task;
            }
        };
        using var hostServices = new ServiceCollection()
            .AddSingleton<IDanmakuPushService>(_ => fixture.Service).BuildServiceProvider();
        _ = hostServices.GetRequiredService<IDanmakuPushService>();
        try
        {
            await fixture.Service.SubscribeAsync(1, "connection", testContext.CancellationToken);
            fixture.Clock.Advance(TimeSpan.FromSeconds(2));
            await fixture.NextPushAsync();
            hostServices.Dispose();
            await fixture.SendCleanup.Task.WaitAsync(Timeout, testContext.CancellationToken);
            release.SetResult();
            await fixture.Service.DisposeAsync().AsTask().WaitAsync(Timeout, testContext.CancellationToken);
            fixture.Clock.Advance(TimeSpan.FromSeconds(4));
            Assert.IsEmpty(fixture.DrainPushes());
        }
        finally
        {
            release.TrySetResult();
        }
    }

    private static TaskCompletionSource Signal() => new(TaskCreationOptions.RunContinuationsAsynchronously);

    private sealed class Fixture(TestContext context, ServiceProvider services, FakeTimeProvider clock,
        Channel<string> pushes, DanmakuPushService service) : IAsyncDisposable
    {
        public FakeTimeProvider Clock { get; } = clock;
        public DanmakuPushService Service { get; } = service;
        public Func<CancellationToken, Task> Send { get; set; } = _ => Task.CompletedTask;
        public Task ScopeGate { get; set; } = Task.CompletedTask;
        public TaskCompletionSource SendCleanup { get; } = Signal();
        public TaskCompletionSource ScopeCleanup { get; } = Signal();

        public static async Task<Fixture> CreateAsync(TestContext context)
        {
            var clock = new FakeTimeProvider();
            var pushes = Channel.CreateUnbounded<string>();
            Fixture? fixture = null;
            var options = new DbContextOptionsBuilder<DyDanmakuDbContext>()
                .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
            var services = new ServiceCollection().AddScoped<DyDanmakuDbContext>(_ =>
                new ObservedDbContext(options, () =>
                {
                    fixture!.ScopeCleanup.TrySetResult();
                    return fixture.ScopeGate;
                })).BuildServiceProvider();
            var clients = new Mock<IHubClients>();
            clients.Setup(c => c.Group(It.IsAny<string>())).Returns((string group) =>
                {
                    var proxy = new Mock<IClientProxy>();
                    proxy.Setup(p => p.SendCoreAsync("ReceiveDanmakus", It.IsAny<object?[]>(), It.IsAny<CancellationToken>()))
                        .Returns((string _, object?[] _, CancellationToken token) =>
                        {
                            pushes.Writer.TryWrite(group);
                            return fixture!.Send(token);
                        });
                    return proxy.Object;
                });
            var hub = new Mock<IHubContext<DyDanmakuHub>>();
            hub.SetupGet(h => h.Clients).Returns(clients.Object);
            var service = new DanmakuPushService(services.GetRequiredService<IServiceScopeFactory>(),
                hub.Object, clock, NullLogger<DanmakuPushService>.Instance);
            fixture = new Fixture(context, services, clock, pushes, service);
            await using var db = new DyDanmakuDbContext(options);
            db.Danmakus.AddRange(
                            new Danmaku { RoomId = 1, Content = "one", CreatedBy = "test", CreatedAt = clock.GetUtcNow().AddSeconds(-1) },
                            new Danmaku { RoomId = 2, Content = "two", CreatedBy = "test", CreatedAt = clock.GetUtcNow().AddSeconds(-1) });
            await db.SaveChangesAsync(context.CancellationToken);
            return fixture;
        }

        public Task<string> NextPushAsync() => pushes.Reader.ReadAsync(context.CancellationToken).AsTask()
            .WaitAsync(Timeout, context.CancellationToken);

        public List<string> DrainPushes()
        {
            var values = new List<string>();
            while (pushes.Reader.TryRead(out var value))
            {
                values.Add(value);
            }
            return values;
        }

        public async ValueTask DisposeAsync()
        {
            await Service.DisposeAsync().AsTask().WaitAsync(Timeout);
            await services.DisposeAsync();
        }
    }

    private sealed class ObservedDbContext(DbContextOptions<DyDanmakuDbContext> options, Func<Task> dispose)
        : DyDanmakuDbContext(options)
    {
        public override async ValueTask DisposeAsync()
        {
            await base.DisposeAsync();
            await dispose();
        }
    }
}

