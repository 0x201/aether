using System.Buffers;
using System.IO.Pipelines;
using System.Runtime.ExceptionServices;

namespace DyDanmaku.API.Application.Services;

public class DyDanmakuClient(
    ILogger<DyDanmakuClient> logger,
    IConfiguration configuration,
    IServiceScopeFactory serviceScopeFactory,
    TimeProvider timeProvider) : IAsyncDisposable
{
    private static readonly TimeSpan[] _reconnectDelays =
    [
        TimeSpan.FromSeconds(1),
        TimeSpan.FromSeconds(2),
        TimeSpan.FromSeconds(4),
        TimeSpan.FromSeconds(8),
        TimeSpan.FromSeconds(16),
        TimeSpan.FromSeconds(30),
    ];
    private readonly string _serverPrefix = configuration.GetSection("Douyu:Apis:DanmakuUrl").Get<string>() ?? "wss://danmuproxy.douyu.com";
    private readonly string _authUserName = configuration.GetSection("Douyu:Auth:UserName").Get<string>() ?? string.Empty;
    private readonly string _authUserId = configuration.GetSection("Douyu:Auth:UserId").Get<string>() ?? string.Empty;
    private readonly Channel<Danmaku> _danmakuChannel = Channel.CreateBounded<Danmaku>(
        new BoundedChannelOptions(500)
        {
            SingleReader = true,
            SingleWriter = false,
            FullMode = BoundedChannelFullMode.DropOldest
        }
    );
    private ClientWebSocket? _client;
    private volatile bool _isConnected;
    private readonly CancellationTokenSource _stopCts = new();
    private readonly SemaphoreSlim _sendGate = new(1, 1);
    private Task? _execution;
    private bool _disposed;

    public string ServerUrl { get; private set; } = string.Empty;
    public int RoomId { get; private set; }


    public Task StartAsync(int roomId, TimeSpan duration, CancellationToken cancellationToken = default)
    {
        ObjectDisposedException.ThrowIf(_disposed, this);
        cancellationToken.ThrowIfCancellationRequested();
        if (_execution is not null)
        {
            throw new InvalidOperationException($"A danmaku client can execute only one capture job");
        }

        _execution = RunAsync(roomId, duration, cancellationToken);
        return _execution;
    }

    private async Task RunAsync(int roomId, TimeSpan duration, CancellationToken cancellationToken)
    {
        RoomId = roomId;
        var server = new UriBuilder(_serverPrefix);
        if (server.Uri.IsDefaultPort)
        {
            server.Port = 8500 + Random.Shared.Next(1, 6);
        }
        ServerUrl = server.Uri.AbsoluteUri;
        logger.ZLogInformation($"Connecting [{ServerUrl}]...");
        _isConnected = false;

        using var durationCts = new CancellationTokenSource(duration, timeProvider);
        using var combinedCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken, durationCts.Token, _stopCts.Token);
        var ct = combinedCts.Token;
        var transportTasks = new List<Task>();
        Task? persisterTask = null;
        Exception? failure = null;

        try
        {
            _client = new ClientWebSocket();
            await _client.ConnectAsync(new Uri(ServerUrl), ct);
            _isConnected = true;

            persisterTask = RunBatchPersisterAsync();
            var receiveTask = RunReceivePipeAsync(ct);
            transportTasks.Add(receiveTask);

            await SendMsgAsync("type@=unsub/mt@=dyh_legend_subscribe/", ct);
            await SendLoginAsync(ct);
            await SendMsgAsync($"type@=joingroup/rid@={RoomId}/gid@=1", ct);

            var heartbeatTask = RunHeartbeatAsync(ct);
            transportTasks.Add(heartbeatTask);
            var finished = await Task.WhenAny(persisterTask, receiveTask, heartbeatTask, Task.Delay(Timeout.InfiniteTimeSpan, ct));

            await finished;
            ct.ThrowIfCancellationRequested();
            throw new IOException($"A capture loop ended unexpectedly for room {RoomId}");
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
        }
        catch (Exception ex)
        {
            failure = ex;
        }
        finally
        {
            _isConnected = false;
            transportTasks.Add(combinedCts.CancelAsync());
            try
            {
                _client?.Abort();
            }
            catch (ObjectDisposedException ex)
            {
                logger.ZLogDebug($"WebSocket was already disposed during cancellation. Exception: {ex}");
            }
            
            try
            {
                await Task.WhenAll(transportTasks);
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {}
            catch (Exception ex)
            {
                if (!ReferenceEquals(failure, ex))
                {
                    failure = failure is null ? ex : new AggregateException(failure, ex);
                }
            }
            finally
            {
                _danmakuChannel.Writer.TryComplete();
                _client?.Dispose();
                _client = null;
            }

            if (persisterTask is not null)
            {
                try
                {
                    await persisterTask;
                }
                catch (Exception ex)
                {
                    if (!ReferenceEquals(failure, ex))
                    {
                        failure = failure is null ? ex : new AggregateException(failure, ex);
                    }
                }
            }
        }

        if (failure is not null)
        {
            ExceptionDispatchInfo.Capture(failure).Throw();
        }
        cancellationToken.ThrowIfCancellationRequested();
        _stopCts.Token.ThrowIfCancellationRequested();
    }

    private async Task RunReceivePipeAsync(CancellationToken cancellationToken)
    {
        using var pipelineCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        // A valid partial packet must fit before backpressure pauses its producer.
        var pipe = new Pipe(new PipeOptions(
            pauseWriterThreshold: DouyuProtocol.MaximumPacketLength + 4096,
            resumeWriterThreshold: DouyuProtocol.MaximumPacketLength
        ));
        await Task.WhenAll(FillAsync(), DrainAsync());

        async Task FillAsync()
        {
            try
            {
                await FillPipeAsync(pipe.Writer, pipelineCts.Token);
            }
            finally
            {
                await pipelineCts.CancelAsync();
            }
        }

        async Task DrainAsync()
        {
            try
            {
                await DrainPipeAsync(pipe.Reader, pipelineCts.Token);
            }
            finally
            {
                await pipelineCts.CancelAsync();
            }
        }
    }

    private async Task FillPipeAsync(PipeWriter writer, CancellationToken cancellationToken)
    {
        try
        {
            while (!cancellationToken.IsCancellationRequested)
            {
                if (!_isConnected || _client?.State != WebSocketState.Open)
                {
                    if (!await ReconnectAsync(cancellationToken))
                    {
                        cancellationToken.ThrowIfCancellationRequested();
                        throw new IOException($"Reconnect attempts exhausted for room {RoomId}");
                    }

                    continue;
                }

                ValueWebSocketReceiveResult result;
                try
                {
                    
                    var memory = writer.GetMemory(4096);
                    using var timeoutCts = new CancellationTokenSource(TimeSpan.FromSeconds(65), timeProvider);
                    using var receiveCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken, timeoutCts.Token);

                    result = await _client.ReceiveAsync(memory, receiveCts.Token);
                }
                catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
                {
                    logger.ZLogWarning($"Receive timeed out from room [{RoomId}], reconnecting...");
                    _isConnected = false;
                    continue;
                }
                catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
                {
                    logger.ZLogError($"Receive error for room [{RoomId}]. Exception: {ex}");
                    _isConnected = false;
                    continue;
                }

                if (result.MessageType == WebSocketMessageType.Close)
                {
                    logger.ZLogInformation($"WebSocket connection closed by remote party for room [{RoomId}]");
                    _isConnected = false;
                    continue;
                }

                writer.Advance(result.Count);

                var flushResult = await writer.FlushAsync(cancellationToken);
                if (flushResult.IsCompleted) break;

            }
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
        }
        finally
        {
            await writer.CompleteAsync();
        }
    }

    private async Task DrainPipeAsync(PipeReader reader, CancellationToken cancellationToken)
    {
        try
        {
            while (!cancellationToken.IsCancellationRequested)
            {
                var readResult = await reader.ReadAsync(cancellationToken);
                var buffer = readResult.Buffer;

                SequencePosition consumed = buffer.Start;

                if (!buffer.IsEmpty)
                {
                    int consumedBytes;
                    if (buffer.IsSingleSegment)
                    {
                        var span = buffer.FirstSpan;
                        consumedBytes = ParseAndPublish(span);
                    }
                    else
                    {
                        var length = (int)buffer.Length;
                        var rented = ArrayPool<byte>.Shared.Rent(length);

                        try
                        {
                            buffer.CopyTo(rented);
                            consumedBytes = ParseAndPublish(rented.AsSpan(0, length));
                        }
                        finally
                        {
                            ArrayPool<byte>.Shared.Return(rented);
                        }
                    }

                    if (consumedBytes > 0)
                    {
                        consumed = buffer.Slice(0, consumedBytes).End;
                    }
                }

                reader.AdvanceTo(consumed, buffer.End);
                if (readResult.IsCompleted) break;
            }
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            logger.ZLogInformation($"DrainPipeAsync cancelled for room [{RoomId}]");
        }
        catch (Exception ex)
        {
            logger.ZLogError($"DrainPipeAsync error for room [{RoomId}]. Exception: {ex}");
            throw;
        }
        finally
        {
            await reader.CompleteAsync();
        }
    }

    private int ParseAndPublish(ReadOnlySpan<byte> data)
    {
        var consumed = 0;
        while (DouyuProtocol.TryReadFrame(data[consumed..], out var frame, out var frameLength))
        {
            consumed += frameLength;
            if (frame.IsEmpty) continue;

            var msgStr = Encoding.UTF8.GetString(frame);
            foreach (var danmaku in DouyuProtocol.ParseChatMessages(msgStr, timeProvider.GetUtcNow()))
            {
                _danmakuChannel.Writer.TryWrite(danmaku);
            }
        }
        return consumed;
    }

    private async Task RunBatchPersisterAsync()
    {
        const int BatchSize = 20;
        const int FlushIntervalSeconds = 5;
        var batch = new List<Danmaku>(BatchSize);

        using var flushTimer = new PeriodicTimer(TimeSpan.FromSeconds(FlushIntervalSeconds), timeProvider);
        var flushTimerTask = flushTimer.WaitForNextTickAsync().AsTask();
        var readTask = _danmakuChannel.Reader.WaitToReadAsync().AsTask();

        try
        {
            while (true)
            {
                var completed = await Task.WhenAny(readTask, flushTimerTask);
                var timerFired = completed == flushTimerTask;

                if (completed == readTask)
                {
                    if (!await readTask)
                    {
                        break;
                    }
                    while (batch.Count < BatchSize && _danmakuChannel.Reader.TryRead(out var item))
                    {
                        batch.Add(item);
                    }
                    readTask = _danmakuChannel.Reader.WaitToReadAsync().AsTask();
                }
                else
                {
                    if (!await flushTimerTask)
                    {
                        break;
                    }
                    flushTimerTask = flushTimer.WaitForNextTickAsync().AsTask();
                }

                if (batch.Count >= BatchSize || (timerFired && batch.Count > 0))
                {
                    await PersistBatchAsync(batch, CancellationToken.None);
                    batch.Clear();
                }
            }
        }
        catch (Exception ex)
        {
            logger.ZLogError($"BatchPersister error for room [{RoomId}]. Exception: {ex}");
            throw;
        }
        finally
        {
            while (_danmakuChannel.Reader.TryRead(out var item)) batch.Add(item);
            if (batch.Count > 0) await PersistBatchAsync(batch, CancellationToken.None);
        }
    }

    private async Task PersistBatchAsync(List<Danmaku> batch, CancellationToken cancellationToken)
    {
        try
        {
            await using var scope = serviceScopeFactory.CreateAsyncScope();
            var dbContext = scope.ServiceProvider.GetRequiredService<DyDanmakuDbContext>();
            await dbContext.Danmakus.AddRangeAsync(batch, cancellationToken);
            var saved = await dbContext.SaveChangesAsync(cancellationToken);
            logger.ZLogInformation($"Saved [{saved}] danmaku(s) to database for room [{RoomId}]");
        }
        catch (Exception ex)
        {
            logger.ZLogError($"Failed to persist danmaku batch for room [{RoomId}]. Exception: {ex}");
            throw;
        }
    }

    private async Task RunHeartbeatAsync(CancellationToken cancellationToken)
    {
        await SendHeartbeatAsync(cancellationToken);

        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(45), timeProvider);

        try
        {
            while (await timer.WaitForNextTickAsync(cancellationToken))
            {
                if (_isConnected && _client?.State == WebSocketState.Open)
                {
                    await SendHeartbeatAsync(cancellationToken);
                }
            }
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            logger.ZLogInformation($"Heartbeat cancelled for room [{RoomId}]");
        }
    }

    private async Task SendHeartbeatAsync(CancellationToken cancellationToken)
    {
        try
        {
            await SendMsgAsync("type@=mrkl/", cancellationToken);
        }
        catch (Exception ex) when (ex is WebSocketException or ObjectDisposedException && !cancellationToken.IsCancellationRequested)
        {
            _isConnected = false;
            logger.ZLogWarning($"Heartbeat failed for room [{RoomId}], reconnection. Exception: {ex}");
        }
    }

    private async Task<bool> ReconnectAsync(CancellationToken cancellationToken)
    {
        logger.ZLogInformation($"Attempting to reconnect for room [{RoomId}]...");

        for (int attempt = 0; attempt < _reconnectDelays.Length; attempt++)
        {
            if (cancellationToken.IsCancellationRequested) return false;

            try
            {
                _client?.Dispose();
                _client = new ClientWebSocket();
                await _client.ConnectAsync(new Uri(ServerUrl), cancellationToken);
                _isConnected = true;

                await SendMsgAsync("type@=unsub/mt@=dyh_legend_subscribe/", cancellationToken);
                await SendLoginAsync(cancellationToken);
                await SendMsgAsync($"type@=joingroup/rid@={RoomId}/gid@=1", cancellationToken);

                logger.ZLogInformation($"Reconnected succcessfully for romm [{RoomId}]");
                return true;
            }
            catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
            {
                var baseDelay = _reconnectDelays[attempt];
                var jitter = TimeSpan.FromMilliseconds(baseDelay.TotalMilliseconds * Random.Shared.NextDouble() * 0.3);
                var delay = baseDelay + jitter;

                logger.ZLogError($"Reconnect attempt {attempt + 1}/{_reconnectDelays.Length} failed for room [{RoomId}], retrying in {delay.TotalSeconds:F1}s. Exception: {ex}");

                try
                {
                    await Task.Delay(delay, timeProvider, cancellationToken);
                }
                catch (OperationCanceledException)
                {
                    return false;
                }
            }
        }

        logger.ZLogError($"All reconnect attempts failed for room [{RoomId}]. Giving up");
        return false;
    }

    private async ValueTask SendLoginAsync(CancellationToken cancellationToken)
    {
        var loginMsg = $"type@=loginreq/roomid@={RoomId}/dfl@=sn@AA=106@ASss@AA=1@Ssn@AA=107@ASss@AA=1@Ssn@AA=108@ASss@AA=1@Ssn@AA=105@ASss@AA=1/username@={_authUserName}/uid@=${_authUserId}/ver@=20220825/aver@=218101901/ct@=0/";
        await SendMsgAsync(loginMsg, cancellationToken);
    }

    public async ValueTask SendCloseGiftAsync(CancellationToken cancellationToken = default)
    {
        var closeGiftMsg = "type@=dmfbdreq/dfl@=sn@AA=105@ASss@AA=1@AS@Ssn@AA=106@ASss@AA=1@AS@Ssn@AA=107@ASss@AA=1@AS@Ssn@AA=108@ASss@AA=1@AS@Ssn@AA=110@ASss@AA=1@AS@Ssn@AA=901@ASss@AA=1@AS@S/";
        await SendMsgAsync(closeGiftMsg, cancellationToken);
    }

    private async ValueTask SendMsgAsync(string msg, CancellationToken cancellationToken)
    {
        await _sendGate.WaitAsync(cancellationToken);
        try
        {
            if (_client?.State != WebSocketState.Open)
            {
                throw new WebSocketException("WebSocket is not connected");
            }
            var payload = DouyuProtocol.Encode(msg);
            await _client.SendAsync(payload.AsMemory(), WebSocketMessageType.Binary, true, cancellationToken);
        }
        finally
        {
            _sendGate.Release();
        }
    }

    public async ValueTask DisposeAsync()
    {
        if (_disposed)
        {
            return;
        }
        _disposed = true;
        try
        {
            await _stopCts.CancelAsync();
            if (_execution is not null)
            {
                try
                {
                    await _execution;
                }
                catch (OperationCanceledException) when (_stopCts.IsCancellationRequested)
                {}
                catch (Exception ex)
                {
                    // StartAsync owns the execution result; disposal must not relabel it as a cleanup failure.
                    logger.ZLogError($"Capture execution failed before disposal for room [{RoomId}]. Exception: {ex}");
                }
            }
        }
        catch (OperationCanceledException) when (_stopCts.IsCancellationRequested)
        {}
        finally
        {
            _danmakuChannel.Writer.TryComplete();
            _client?.Dispose();
            _stopCts.Dispose();
            _sendGate.Dispose();
        }
        
        GC.SuppressFinalize(this);
    }
}
