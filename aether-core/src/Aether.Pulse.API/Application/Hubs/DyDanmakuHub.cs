namespace Aether.Pulse.API.Application.Hubs;

public class DyDanmakuHub(
    ILogger<DyDanmakuHub> logger,
    IDanmakuPushService danmakuPushService) : Hub
{

    public async Task JoinRoom(int roomId)
    {
        logger.ZLogInformation($"Room Id: {roomId}");
        var connectionId = Context.ConnectionId;
        var groupName = GetRoomGroupName(roomId);

        await Groups.AddToGroupAsync(connectionId, groupName, Context.ConnectionAborted);
        try
        {
            await danmakuPushService.SubscribeAsync(roomId, connectionId, Context.ConnectionAborted);
        }
        catch (Exception ex)
        {
            logger.ZLogError($"Failed to subscribe connection [{connectionId}] to room [{roomId}]. Exception: {ex}");
            await Groups.RemoveFromGroupAsync(connectionId, groupName);
            throw;
        }

        logger.ZLogInformation($"User {connectionId} joined room: {roomId}");

        await Clients.Caller.SendAsync("RoomJoined", roomId, Context.ConnectionAborted);
    }

    public async Task LeaveRoom(int roomId)
    {
        var connectionId = Context.ConnectionId;
        var groupName = GetRoomGroupName(roomId);

        await Groups.RemoveFromGroupAsync(connectionId, groupName, Context.ConnectionAborted);
        await danmakuPushService.UnsubscribeAsync(roomId, connectionId, Context.ConnectionAborted);

        logger.ZLogInformation($"User {connectionId} left room: {roomId}");

        await Clients.Caller.SendAsync("RoomLeft", roomId, Context.ConnectionAborted);
    }

    public Task Heartbeat()
    {
        return Task.CompletedTask;
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var connectionId = Context.ConnectionId;

        await danmakuPushService.DisconnectAsync(connectionId);
        await base.OnDisconnectedAsync(exception);
    }

    private static string GetRoomGroupName(int roomId)
    {
        return $"Room_{roomId}";
    }

}
