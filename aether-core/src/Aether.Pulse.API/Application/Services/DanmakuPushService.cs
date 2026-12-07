namespace Aether.Pulse.API.Application.Services;

public class DanmakuPushService(
    IServiceScopeFactory serviceScopeFactory,
    IHubContext<DyDanmakuHub> hubContext,
    TimeProvider timeProvider,
    ILogger<DanmakuPushService> logger)
    : IDanmakuPushService, IHostedService, IAsyncDisposable, IDisposable
{
    private readonly SemaphoreSlim _gate = new(1, 1);
    private readonly Dictionary<int, RoomPush> _rooms = [];
    private bool _stopping;


    public Task StartAsync(CancellationToken cancellationToken)
    {
        logger.ZLogInformation($"Danmaku Pushing service started");
        return Task.CompletedTask;
    }

    public async Task SubscribeAsync(int roomId, string connectionId, CancellationToken cancellationToken = default)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(roomId);
        ArgumentException.ThrowIfNullOrEmpty(connectionId);

        while (true)
        {
            Task? pendingStop;
            await _gate.WaitAsync(cancellationToken);
            try
            {
                ObjectDisposedException.ThrowIf(_stopping, this);
                if (_rooms.TryGetValue(roomId, out var room))
                {
                    pendingStop = room.StopTask;
                    if (pendingStop is null)
                    {
                        room.Connections.Add(connectionId);
                        return;
                    }
                }
                else
                {
                    room = new RoomPush(roomId, timeProvider.GetUtcNow().AddSeconds(-10));
                    room.Connections.Add(connectionId);
                    _rooms.Add(roomId, room);
                    room.Execution = RunPeriodicPushAsync(room);
                    return;
                }
            }
            finally
            {
                _gate.Release();
            }

            await pendingStop.WaitAsync(cancellationToken);
        }
    }

    public async Task UnsubscribeAsync(int roomId, string connectionId, CancellationToken cancellationToken = default)
    {
        Task? stopping = null;
        await _gate.WaitAsync(cancellationToken);
        try
        {
            if (_rooms.TryGetValue(roomId, out var room))
            {
                stopping = UnsubcribeRoom(room, connectionId);
            }
        }
        finally
        {
            _gate.Release();
        }

        if (stopping is not null)
        {
            await stopping.WaitAsync(cancellationToken);
        }
    }

    public async Task DisconnectAsync(string connectionId, CancellationToken cancellationToken = default)
    {
        var stops = new List<Task>();
        await _gate.WaitAsync(cancellationToken);
        try
        {
            foreach (var room in _rooms.Values)
            {
                var stop = UnsubcribeRoom(room, connectionId);
                if (stop is not null)
                {
                    stops.Add(stop);
                }
            }
        }
        finally
        {
            _gate.Release();
        }

        await Task.WhenAll(stops).WaitAsync(cancellationToken);
    }

    private Task? UnsubcribeRoom(RoomPush room, string connectionId)
    {
        if (!room.Connections.Contains(connectionId))
        {
            return null;
        }
        if (room.StopTask is not null || room.Connections.Count == 1)
        {
            return room.StopTask ??= StopRoomAsync(room);
        }

        room.Connections.Remove(connectionId);
        return null;
    }

    public async Task StopAsync(CancellationToken cancellationToken)
    {
        Task[] stops;
        await _gate.WaitAsync(CancellationToken.None);
        try
        {
            _stopping = true;
            stops = [.._rooms.Values.Select(room => room.StopTask ??= StopRoomAsync(room))];
        }
        finally
        {
            _gate.Release();
        }

        await Task.WhenAll(stops).WaitAsync(cancellationToken);
    }

    private async Task StopRoomAsync(RoomPush room)
    {
        try
        {
            await Task.WhenAll(room.Cancellation.CancelAsync(), room.Execution);
        }
        catch (Exception ex)
        {
            logger.ZLogError($"Failed to stop push loop for room [{room.RoomId}]. Exception: {ex}");
            throw;
        }
        finally
        {
            await _gate.WaitAsync();
            try
            {
                _rooms.Remove(room.RoomId);
                room.Cancellation.Dispose();
            }
            finally
            {
                _gate.Release();
            }
        }
    }

    private async Task RunPeriodicPushAsync(RoomPush room)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(2), timeProvider);
        try
        {
            while (await timer.WaitForNextTickAsync(room.Cancellation.Token))
            {
                try
                {
                    await PushDanmakuForRoomAsync(room, room.Cancellation.Token);
                }
                catch (OperationCanceledException ex) when (room.Cancellation.IsCancellationRequested && ex.CancellationToken == room.Cancellation.Token)
                {
                    break;
                }
                catch (Exception ex)
                {
                    logger.ZLogError($"Failed to push danmaku for room [{room.RoomId}]. Exception: {ex}");
                    if (room.Cancellation.IsCancellationRequested)
                    {
                        throw;
                    }
                }
            }
        }
        catch (OperationCanceledException ex) when (room.Cancellation.IsCancellationRequested && ex.CancellationToken == room.Cancellation.Token)
        { }
    }

    private async Task PushDanmakuForRoomAsync(RoomPush room, CancellationToken cancellationToken)
    {
        await using var scope = serviceScopeFactory.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<DyDanmakuDbContext>();
        var danmakus = await dbContext.Danmakus
            .Where(d => d.RoomId == room.RoomId && (d.CreatedAt > room.LastPushTime 
                || (d.CreatedAt == room.LastPushTime && d.Id > room.LastPushId)))
            .OrderBy(d => d.CreatedAt)
            .ThenBy(d => d.Id)
            .Take(30)
            .ToListAsync(cancellationToken);

        if (danmakus.Count > 0)
        {
            var dtos = danmakus
                .Select(DanmakuMapping.MapToDto)
                .ToList();
            await hubContext.Clients.Group($"Room_{room.RoomId}")
                .SendAsync("ReceiveDanmakus", dtos, cancellationToken);
            var last = danmakus[^1];
            room.LastPushTime = danmakus.Max(d => d.CreatedAt);
            room.LastPushId = last.Id;
        }
    }

    public async ValueTask DisposeAsync()
    {
        await StopAsync(CancellationToken.None);
        GC.SuppressFinalize(this);
    }

    public void Dispose()
    {
        _ = StopAsync(CancellationToken.None);
        GC.SuppressFinalize(this);
    }

    private sealed class RoomPush(int RoomId, DateTimeOffset LastPushTime)
    {
        public int RoomId { get; } = RoomId;
        public DateTimeOffset LastPushTime { get; set; } = LastPushTime;
        public int LastPushId { get; set; } = int.MaxValue;
        public HashSet<string> Connections { get; } = [with(StringComparer.Ordinal)];
        public CancellationTokenSource Cancellation { get; } = new();
        public Task Execution { get; set; } = Task.CompletedTask;
        public Task? StopTask { get; set; }
    }
}
