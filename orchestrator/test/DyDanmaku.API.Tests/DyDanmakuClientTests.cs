
using System.Buffers.Binary;
using System.Net.WebSockets;
using System.Text;
using System.Threading.Channels;
using Aether.Shared.Interceptors;
using DyDanmaku.API.Application.Enums;
using DyDanmaku.API.Application.Interfaces;
using DyDanmaku.API.Application.Services;
using DyDanmaku.Domain.Entity;
using DyDanmaku.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Time.Testing;

namespace DyDanmaku.API.Tests;

[TestClass]
public class DyDanmakuClientTests(TestContext testContext)
{
    private static readonly TimeSpan TestTimeout = TimeSpan.FromSeconds(10);

    [TestMethod]
    public async Task StartAsync_FragmentedLargePacket_StopWaitsForPersistenceAndDrainsTail()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        var releaseSave = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        fixture.Observer.SaveGate = releaseSave.Task;
        try
        {
            Assert.IsTrue(await fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
            var socket = await fixture.ConnectionAsync();
            await fixture.HandshakeAsync();
            var messages = Enumerable.Range(0, 21)
                .Select(i => $"type@=chatmsg/rid@=1/uid@=u{i}/txt@={(i == 0 ? new string('x', 70000) : $"text{i}")}/");
            var packet = ServerPacket(string.Join('\0', messages));
            await socket.SendAsync(packet.AsMemory(0, 2), WebSocketMessageType.Binary, false, testContext.CancellationToken);
            await socket.SendAsync(packet.AsMemory(2, 6), WebSocketMessageType.Binary, false, testContext.CancellationToken);
            await socket.SendAsync(packet.AsMemory(8), WebSocketMessageType.Binary, true, testContext.CancellationToken);
            await fixture.Observer.SaveStarted.Task.WaitAsync(TestTimeout, testContext.CancellationToken);

            var stopping = fixture.Manager.StopAsync(1, testContext.CancellationToken);
            await fixture.StatusAsync(JobStatus.Stopping);
            Assert.IsFalse(stopping.IsCompleted);
            releaseSave.SetResult();
            Assert.IsTrue(await stopping.WaitAsync(TestTimeout, testContext.CancellationToken));

            var danmakus = await fixture.ReadDanmakusAsync();
            Assert.HasCount(21, danmakus);
            Assert.AreSequenceEqual([.. Enumerable.Range(0, 21).Select(i => $"u{i}")], danmakus.Select(d => d.UserId).ToArray(), SequenceOrder.InAnyOrder);
            Assert.AreEqual(70000, danmakus.Single(d => d.UserId == "u0").Content!.Length);
            var job = await fixture.ReadJobAsync();
            Assert.AreEqual(JobStatus.Cancelled.ToString(), job.Status);
            Assert.IsNull(job.FailureReason);
            Assert.HasCount(2, fixture.Observer.SaveTokens);
            Assert.IsTrue(fixture.Observer.SaveTokens.All(token => !token.CanBeCanceled));
        }
        finally
        {
            releaseSave.TrySetResult();
        }
    }

    [TestMethod]
    // 0 references
    public async Task StartAsync_CoalescedPacketsAndDeadline_PersistsChatsAndCompletesWithoutFailure()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        Assert.IsTrue(await fixture.Manager.StartAsync(1, 60, testContext.CancellationToken));
        var socket = await fixture.ConnectionAsync();
        await fixture.HandshakeAsync();
        var packet = Enumerable.Range(0, 20)
            .SelectMany(i => ServerPacket($"type@=chatmsg/rid@=1/uid@=u{i}/txt@=text{i}/"))
            .Concat(ServerPacket("type@=mrkl/")).ToArray();
        await socket.SendAsync(packet.AsMemory(), WebSocketMessageType.Binary, true, testContext.CancellationToken);
        await fixture.Observer.Persisted.Reader.ReadAsync(testContext.CancellationToken).AsTask()
            .WaitAsync(TestTimeout, testContext.CancellationToken);

        await fixture.Clock.WaitForTimerAsync(TimeSpan.FromSeconds(45), testContext.CancellationToken);
        fixture.Clock.Advance(TimeSpan.FromSeconds(45));
        Assert.AreEqual("type@=mrkl/", await fixture.MessageAsync());
        fixture.Clock.Advance(TimeSpan.FromSeconds(15));
        await fixture.StatusAsync(JobStatus.Completed);

        Assert.HasCount(20, await fixture.ReadDanmakusAsync());
        var job = await fixture.ReadJobAsync();
        Assert.AreEqual(JobStatus.Completed.ToString(), job.Status);
        Assert.IsNull(job.FailureReason);
        Assert.AreEqual(fixture.Clock.GetUtcNow(), job.EndTime);
    }

    [TestMethod]

    public async Task StartAsync_MalformedPacket_FailsCaptureWithoutRelabellingAsDisposalFailure()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        Assert.IsTrue(await fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
        var socket = await fixture.ConnectionAsync();
        await fixture.HandshakeAsync();
        var header = new byte[4];
        BinaryPrimitives.WriteUInt32LittleEndian(header, 4294967292u);
        await socket.SendAsync(header.AsMemory(), WebSocketMessageType.Binary, true, testContext.CancellationToken);
        await fixture.StatusAsync(JobStatus.Failed);

        var job = await fixture.ReadJobAsync();
        Assert.AreEqual(JobStatus.Failed.ToString(), job.Status);
        Assert.AreEqual("Capture:InvalidDataException", job.FailureReason);
        Assert.IsNotNull(job.EndTime);
        Assert.IsEmpty(await fixture.ReadDanmakusAsync());
    }

    [TestMethod]
    [DataRow(false, 2)]
    [DataRow(true, 20)]
    public async Task StartAsync_DisconnectWithPartialFrame_ResubscribesWithoutMixingConnections(
        bool abort, int partialLength)
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        Assert.IsTrue(await fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
        var first = await fixture.ConnectionAsync();
        await fixture.HandshakeAsync();
        var original = await fixture.ReadJobAsync();
        var partial = ServerPacket($"type@=chatmsg/rid@=1/uid@=incomplete/txt@={new string('x', 1000)}/");
        var data = ChatBatch("before").Concat(partial.Take(partialLength)).ToArray();
        await first.SendAsync(data.AsMemory(), WebSocketMessageType.Binary, true, testContext.CancellationToken);
        await fixture.PersistedAsync();
        if (abort)
        {
            first.Abort();
        }
        else
        {
            await first.CloseOutputAsync(WebSocketCloseStatus.NormalClosure, "Reconnect test",
                testContext.CancellationToken);
        }

        var second = await fixture.ConnectionAsync();
        await fixture.HandshakeAsync();
        await second.SendAsync(ChatBatch("after").AsMemory(), WebSocketMessageType.Binary, true,
            testContext.CancellationToken);
        await fixture.PersistedAsync();
        var running = await fixture.ReadJobAsync();
        Assert.AreEqual(original.Id, running.Id);
        Assert.AreEqual(original.StartTime, running.StartTime);
        Assert.AreEqual(original.Duration, running.Duration);
        Assert.AreEqual(JobStatus.Running.ToString(), running.Status);
        Assert.IsTrue(await fixture.Manager.StopAsync(1, testContext.CancellationToken));

        var saved = await fixture.ReadDanmakusAsync();
        Assert.HasCount(40, saved);
        CollectionAssert.AreEquivalent(
            Enumerable.Range(0, 20).Select(i => $"before{i}")
                .Concat(Enumerable.Range(0, 20).Select(i => $"after{i}")).ToArray(),
            saved.Select(d => d.UserId).ToArray());
        Assert.AreEqual(JobStatus.Cancelled.ToString(), (await fixture.ReadJobAsync()).Status);
    }

    [TestMethod]
    public async Task StartAsync_ReconnectAfterRejectedAttempt_KeepsOriginalDeadline()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        Assert.IsTrue(await fixture.Manager.StartAsync(1, 60, testContext.CancellationToken));
        var first = await fixture.ConnectionAsync();
        await fixture.HandshakeAsync();
        var original = await fixture.ReadJobAsync();
        fixture.Control.RejectConnections = true;
        first.Abort();
        var delay = await fixture.Clock.NextRetryDelayAsync(testContext.CancellationToken);
        fixture.Control.RejectConnections = false;
        fixture.Clock.Advance(delay);

        var second = await fixture.ConnectionAsync();
        await fixture.HandshakeAsync();
        await second.SendAsync(ChatBatch("recovered").AsMemory(), WebSocketMessageType.Binary, true,
            testContext.CancellationToken);
        await fixture.PersistedAsync();
        fixture.Clock.Advance(TimeSpan.FromSeconds(60) - delay);
        await fixture.StatusAsync(JobStatus.Completed);

        var completed = await fixture.ReadJobAsync();
        Assert.AreEqual(original.Id, completed.Id);
        Assert.AreEqual(original.StartTime, completed.StartTime);
        Assert.AreEqual(original.Duration, completed.Duration);
        Assert.AreEqual(original.StartTime.AddSeconds(original.Duration), completed.EndTime);
        Assert.IsNull(completed.FailureReason);
        Assert.HasCount(20, await fixture.ReadDanmakusAsync());
        Assert.ContainsSingle(rejected => rejected, fixture.Control.DrainAttempts());
    }

    [TestMethod]
    public async Task StartAsync_ReconnectAttemptsExhausted_PersistsFailureAfterBoundedRetries()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        Assert.IsTrue(await fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
        var socket = await fixture.ConnectionAsync();
        await fixture.HandshakeAsync();
        fixture.Control.RejectConnections = true;
        socket.Abort();

        foreach (var seconds in new[] { 1, 2, 4, 8, 16, 30 })
        {
            var delay = await fixture.Clock.NextRetryDelayAsync(testContext.CancellationToken);
            Assert.IsGreaterThanOrEqualTo(TimeSpan.FromSeconds(seconds), delay);
            Assert.IsLessThan(TimeSpan.FromSeconds(seconds * 1.5), delay);
            fixture.Clock.Advance(delay);
        }
        await fixture.StatusAsync(JobStatus.Failed);

        Assert.AreEqual(6, fixture.Control.DrainAttempts().Count(rejected => rejected));
        var job = await fixture.ReadJobAsync();
        Assert.AreEqual("Capture:IOException", job.FailureReason);
        Assert.IsNotNull(job.EndTime);
        Assert.IsEmpty(await fixture.ReadDanmakusAsync());
    }

    [TestMethod]
    [DataRow(false)]
    [DataRow(true)]
    public async Task StartAsync_ReconnectBackoffPending_StopOrDeadlineEndsWithoutFailure(bool deadline)
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        Assert.IsTrue(await fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
        var socket = await fixture.ConnectionAsync();
        await fixture.HandshakeAsync();
        fixture.Control.RejectConnections = true;
        socket.Abort();
        await fixture.Clock.NextRetryDelayAsync(testContext.CancellationToken);

        if (deadline)
        {
            fixture.Clock.Advance(TimeSpan.FromHours(1));
            await fixture.StatusAsync(JobStatus.Completed);
        }
        else
        {
            Assert.IsTrue(await fixture.Manager.StopAsync(1, testContext.CancellationToken)
                .WaitAsync(TestTimeout, testContext.CancellationToken));
        }

        var job = await fixture.ReadJobAsync();
        Assert.AreEqual((deadline ? JobStatus.Completed : JobStatus.Cancelled).ToString(), job.Status);
        Assert.IsNull(job.FailureReason);
        Assert.IsNotNull(job.EndTime);
    }

    [TestMethod]
    [DataRow(false)]
    [DataRow(true)]
    public async Task StartAsync_BatchSaveFails_DoesNotReplayUncertainWrite(bool afterCommit)
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        fixture.Observer.FailedSaveAttempt = 1;
        fixture.Observer.FailAfterCommit = afterCommit;
        Assert.IsTrue(await fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
        var socket = await fixture.ConnectionAsync();
        await fixture.HandshakeAsync();
        await socket.SendAsync(ChatBatch("chat").AsMemory(), WebSocketMessageType.Binary, true,
            testContext.CancellationToken);
        await fixture.StatusAsync(JobStatus.Failed);

        Assert.HasCount(1, fixture.Observer.SaveTokens, "A failed/uncertain batch must not be replayed");
        Assert.HasCount(afterCommit ? 20 : 0, await fixture.ReadDanmakusAsync());
        var job = await fixture.ReadJobAsync();
        Assert.AreEqual("Capture:IOException", job.FailureReason);
        Assert.IsNotNull(job.EndTime);
    }

    [TestMethod]
    public async Task StopAsync_FinalBatchSaveFails_ReportsFailureInsteadOfSuccessfulStop()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        var releaseSave = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        fixture.Observer.SaveGate = releaseSave.Task;
        fixture.Observer.FailedSaveAttempt = 2;
        try
        {
            Assert.IsTrue(await fixture.Manager.StartAsync(1, 3600, testContext.CancellationToken));
            var socket = await fixture.ConnectionAsync();
            await fixture.HandshakeAsync();
            var packet = ServerPacket(string.Join('\0', Enumerable.Range(0, 21)
                .Select(i => $"type@=chatmsg/rid@=1/uid@=chat{i}/txt@=text{i}/")));
            await socket.SendAsync(packet.AsMemory(), WebSocketMessageType.Binary, true, testContext.CancellationToken);
            await fixture.Observer.SaveStarted.Task.WaitAsync(TestTimeout, testContext.CancellationToken);

            var stopping = fixture.Manager.StopAsync(1, testContext.CancellationToken);
            await fixture.StatusAsync(JobStatus.Stopping);
            releaseSave.SetResult();
            await Assert.ThrowsAsync<IOException>(() => stopping.WaitAsync(TestTimeout, testContext.CancellationToken));

            Assert.HasCount(2, fixture.Observer.SaveTokens);
            Assert.IsTrue(fixture.Observer.SaveTokens.All(token => !token.CanBeCanceled));
            Assert.HasCount(20, await fixture.ReadDanmakusAsync());
            var job = await fixture.ReadJobAsync();
            Assert.AreEqual(JobStatus.Failed.ToString(), job.Status);
            Assert.AreEqual("Capture:IOException", job.FailureReason);
        }
        finally
        {
            releaseSave.TrySetResult();
        }
    }

    private static byte[] ChatBatch(string userPrefix)
    {
        return [.. Enumerable.Range(0, 20).SelectMany(i => ServerPacket($"type@=chatmsg/rid@=1/uid@={userPrefix}{i}/txt@=text{i}/"))];
    }

    // 3 references
    private static byte[] ServerPacket(string message)
    {
        var text = Encoding.UTF8.GetBytes(message + '\0');
        var packet = new byte[text.Length + 12];
        BinaryPrimitives.WriteUInt32LittleEndian(packet, (uint)(text.Length + 8));
        BinaryPrimitives.WriteUInt32LittleEndian(packet.AsSpan(4), (uint)(text.Length + 8));
        BinaryPrimitives.WriteUInt16LittleEndian(packet.AsSpan(8), 690);
        text.CopyTo(packet, 12);
        return packet;
    }

    // 5 references
    private sealed class Fixture(TestContext context, WebApplication server, ServiceProvider services,
        Channel<WebSocket> connections, Channel<string> messages, ObservedClock clock,
        CaptureObserver observer, CaptureJobManager manager, ConnectionControl control) : IAsyncDisposable
    {
        // 6 references
        public CaptureJobManager Manager { get; } = manager;
        // 4 references
        public ObservedClock Clock { get; } = clock;
        // 6 references
        public CaptureObserver Observer { get; } = observer;

        public ConnectionControl Control { get; } = control;

        // 3 references
        public static async Task<Fixture> CreateAsync(TestContext context)
        {
            var connections = Channel.CreateUnbounded<WebSocket>();
            var messages = Channel.CreateUnbounded<string>();
            var control = new ConnectionControl();
            var builder = WebApplication.CreateBuilder(new WebApplicationOptions
            {
                EnvironmentName = Environments.Production
            });
            builder.WebHost.UseUrls("http://127.0.0.1:0");
            builder.Logging.ClearProviders();
            var server = builder.Build();
            server.UseWebSockets();
            server.Map("/socket", async httpContext =>
            {
                var rejected = control.RejectConnections;
                control.Attempts.Writer.TryWrite(rejected);
                if (rejected)
                {
                    httpContext.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
                    return;
                }
                using var socket = await httpContext.WebSockets.AcceptWebSocketAsync();
                await connections.Writer.WriteAsync(socket, httpContext.RequestAborted);
                try
                {
                    var buffer = new byte[4096];
                    while (socket.State == WebSocketState.Open)
                    {
                        using var packet = new MemoryStream();
                        WebSocketReceiveResult result;
                        do
                        {
                            result = await socket.ReceiveAsync(new ArraySegment<byte>(buffer), httpContext.RequestAborted);
                            if (result.MessageType == WebSocketMessageType.Close)
                            {
                                return;
                            }
                            packet.Write(buffer, 0, result.Count);
                        } while (!result.EndOfMessage);
                        var bytes = packet.ToArray();
                        await messages.Writer.WriteAsync(Encoding.UTF8.GetString(bytes, 12, bytes.Length - 13),
                            httpContext.RequestAborted);
                    }
                }
                catch (WebSocketException ex)
                {
                    server.Logger.LogDebug(ex, "Test capture client disconnected.");
                }
                catch (OperationCanceledException) when (httpContext.RequestAborted.IsCancellationRequested)
                {
                }
            });
            await server.StartAsync(context.CancellationToken);
            var clock = new ObservedClock();
            var observer = new CaptureObserver();
            var databaseName = Guid.NewGuid().ToString("N");
            var root = new InMemoryDatabaseRoot();
            var audit = new AuditableEntityInterceptor(new HttpContextAccessor());
            var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Douyu:Apis:DanmakuUrl"] = server.Urls.Single().Replace("http://", "ws://") + "/socket"
            }).Build();
            var services = new ServiceCollection()
                .AddLogging(logging => logging.ClearProviders())
                .AddHttpClient()
                .AddSingleton<TimeProvider>(clock)
                .AddSingleton<IConfiguration>(configuration)
                .AddDbContext<DyDanmakuDbContext>(options => options.UseInMemoryDatabase(databaseName, root)
                    .AddInterceptors(audit, observer))
                .AddScoped<ICaptureJobRepository, CaptureJobRepository>()
                .AddTransient<DyDanmakuClient>()
                .AddScoped<IDanmakuCaptureService, DanmakuCaptureService>()
                .BuildServiceProvider(new ServiceProviderOptions { ValidateScopes = true, ValidateOnBuild = true });
            await using (var scope = services.CreateAsyncScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<DyDanmakuDbContext>();
                db.Rooms.Add(new Room { RoomId = 1, RoomName = "Test room" });
                await db.SaveChangesAsync(context.CancellationToken);
            }
            var manager = new CaptureJobManager(services.GetRequiredService<IServiceScopeFactory>(),
                clock, NullLogger<CaptureJobManager>.Instance);
            await ((IHostedService)manager).StartAsync(context.CancellationToken);
            return new Fixture(context, server, services, connections, messages, clock, observer, manager, control);
        }

        public async Task PersistedAsync()
        {
            await Observer.Persisted.Reader.ReadAsync(context.CancellationToken).AsTask().WaitAsync(TestTimeout, context.CancellationToken);
        }

        // 3 references
        public async Task<WebSocket> ConnectionAsync()
        {
            return await connections.Reader.ReadAsync(context.CancellationToken).AsTask()
                .WaitAsync(TestTimeout, context.CancellationToken);
        }

        // 5 references
        public async Task<string> MessageAsync()
        {
            return await messages.Reader.ReadAsync(context.CancellationToken).AsTask().WaitAsync(TestTimeout, context.CancellationToken);
        }

        public async Task HandshakeAsync()
        {
            Assert.AreEqual("type@=unsub/mt@=dyh_legend_subscribe/", await MessageAsync());
            Assert.Contains("type@=loginreq/roomid@=1/", await MessageAsync());
            Assert.AreEqual("type@=joingroup/rid@=1/gid@=1", await MessageAsync());
            Assert.AreEqual("type@=mrkl/", await MessageAsync());
        }

        // 3 references
        public async Task StatusAsync(JobStatus status)
        {
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(context.CancellationToken);
            timeout.CancelAfter(TestTimeout);
            while (await Observer.Statuses.Reader.ReadAsync(timeout.Token) != status.ToString())
            {
            }
        }

        // 3 references
        public async Task<List<Danmaku>> ReadDanmakusAsync()
        {
            await using var scope = services.CreateAsyncScope();
            return await scope.ServiceProvider.GetRequiredService<DyDanmakuDbContext>().Danmakus
                .AsNoTracking().ToListAsync(context.CancellationToken);
        }

        // 3 references
        public async Task<CaptureJob> ReadJobAsync()
        {
            await using var scope = services.CreateAsyncScope();
            return await scope.ServiceProvider.GetRequiredService<DyDanmakuDbContext>().CaptureJobs
                .AsNoTracking().SingleAsync(context.CancellationToken);
        }

        // 0 references
        public async ValueTask DisposeAsync()
        {
            try
            {
                await ((IHostedService)Manager).StopAsync(CancellationToken.None).WaitAsync(TestTimeout, context.CancellationToken);
            }
            finally
            {
                Manager.Dispose();
                try
                {
                    await services.DisposeAsync();
                }
                finally
                {
                    await server.DisposeAsync();
                }
            }
        }
    }

    private sealed class ConnectionControl
    {
        public volatile bool RejectConnections;
        public Channel<bool> Attempts { get; } = Channel.CreateUnbounded<bool>();

        public List<bool> DrainAttempts()
        {
            var attempts = new List<bool>();
            while (Attempts.Reader.TryRead(out var rejected))
            {
                attempts.Add(rejected);
            }
            return attempts;
        }
    }

    // 3 references
    private sealed class ObservedClock : TimeProvider
    {
        // 5 references
        private readonly FakeTimeProvider _inner = new();
        // 2 references
        private readonly Channel<TimeSpan> _periods = Channel.CreateUnbounded<TimeSpan>();
        private readonly Channel<TimeSpan> _retryDelays = Channel.CreateUnbounded<TimeSpan>();

        // 1 reference
        public override DateTimeOffset GetUtcNow() => _inner.GetUtcNow();

        // 0 references
        public override long GetTimestamp() => _inner.GetTimestamp();
        // 0 references
        public override long TimestampFrequency => _inner.TimestampFrequency;
        // 2 references
        public void Advance(TimeSpan duration) => _inner.Advance(duration);

        // 0 references
        public override ITimer CreateTimer(TimerCallback callback, object? state, TimeSpan dueTime, TimeSpan period)
        {
            var timer = _inner.CreateTimer(callback, state, dueTime, period);
            _periods.Writer.TryWrite(period);
            if (period == Timeout.InfiniteTimeSpan && dueTime > TimeSpan.Zero && dueTime < TimeSpan.FromSeconds(40))
            {
                _retryDelays.Writer.TryWrite(dueTime);
            }
            return timer;
        }

        public async Task<TimeSpan> NextRetryDelayAsync(CancellationToken cancellationToken)
        {
            return await _retryDelays.Reader.ReadAsync(cancellationToken).AsTask().WaitAsync(TestTimeout, cancellationToken);
        }

        // 1 reference
        public async Task WaitForTimerAsync(TimeSpan period, CancellationToken cancellationToken)
        {
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeout.CancelAfter(TestTimeout);
            while (await _periods.Reader.ReadAsync(timeout.Token) != period)
            {
            }
        }
    }

    // 3 references
    private sealed class CaptureObserver : SaveChangesInterceptor
    {
        // 2 references
        public TaskCompletionSource SaveStarted { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        // 2 references
        public Task SaveGate { get; set; } = Task.CompletedTask;
        // 3 references
        public List<CancellationToken> SaveTokens { get; } = [];
        public int? FailedSaveAttempt {get;set;}
        public bool FailAfterCommit { get; set; }
        
        // 2 references
        public Channel<int> Persisted { get; } = Channel.CreateUnbounded<int>();
        // 2 references
        public Channel<string> Statuses { get; } = Channel.CreateUnbounded<string>();

        // 0 references
        public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData eventData,
            InterceptionResult<int> result, CancellationToken cancellationToken = default)
        {
            if (eventData.Context!.ChangeTracker.Entries<Danmaku>().Any())
            {
                SaveTokens.Add(cancellationToken);
                SaveStarted.TrySetResult();
                await SaveGate.WaitAsync(cancellationToken);
                if (!FailAfterCommit && SaveTokens.Count == FailedSaveAttempt)
                {
                    throw new IOException($"Simulated database write failure.");
                }
            }
            return result;
        }

        // 0 references
        public override ValueTask<int> SavedChangesAsync(SaveChangesCompletedEventData eventData,
            int result, CancellationToken cancellationToken = default)
        {
            if (eventData.Context!.ChangeTracker.Entries<Danmaku>().Any())
            {
                if (FailAfterCommit && SaveTokens.Count == FailedSaveAttempt)
                {
                    throw new IOException($"Simulated acknowledgement failure after commit.");
                }
                Persisted.Writer.TryWrite(result);
            }

            foreach (var entry in eventData.Context.ChangeTracker.Entries<CaptureJob>())
            {
                Statuses.Writer.TryWrite(entry.Entity.Status);
            }

            return ValueTask.FromResult(result);
        }
    }
}
