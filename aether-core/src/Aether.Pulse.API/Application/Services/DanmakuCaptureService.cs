namespace Aether.Pulse.API.Application.Services;

public class DanmakuCaptureService(
    IServiceScopeFactory serviceScopeFactory,
    DyDanmakuClient client,
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration,
    ILogger<DanmakuCaptureService> logger) : IDanmakuCaptureService
{

    public async Task PrepareAsync(int roomId, CancellationToken cancellationToken)
    {
        await using var scope = serviceScopeFactory.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<DyDanmakuDbContext>();
        if (await dbContext.Rooms.AnyAsync(x => x.RoomId == roomId, cancellationToken))
        {
            return;
        }

        var roomInfo = await FetchRoomInfoAsync(roomId, cancellationToken);
        var roomName = roomInfo.Data?.AnchorInfo?.Nickname ?? "unknown";
        dbContext.Rooms.Add(new Room
        {
            RoomId = roomId,
            RoomName = roomName,
            CreatedAt = DateTimeOffset.UtcNow
        });

        await dbContext.SaveChangesAsync(cancellationToken);
        logger.ZLogInformation($"Added room [{roomName}({roomId})] to the database.");
    }

    private async Task<RoomUserInfoDto> FetchRoomInfoAsync(int roomId, CancellationToken cancellationToken)
    {
        var url = $"{configuration.GetSection("Douyu:Apis:RoomUserInfoEndpoint").Get<string>()}{roomId}";
        var httpClient = httpClientFactory.CreateClient();
        httpClient.Timeout = TimeSpan.FromSeconds(10);
        using var response = await httpClient.GetAsync(url, cancellationToken);
        response.EnsureSuccessStatusCode();
        var content = await response.Content.ReadAsStringAsync(cancellationToken);
        var roomInfo = JsonSerializer.Deserialize<RoomUserInfoDto>(content)
            ?? throw new JsonException($"Room info for room {roomId} was null.");
        if (roomInfo.Error != 0)
        {
            throw new InvalidOperationException($"Failed to retrieve room {roomId}: {roomInfo.Msg}");
        }

        return roomInfo;
    }

    public Task CaptureAsync(int roomId, TimeSpan duration, CancellationToken cancellationToken)
    {
        return client.StartAsync(roomId, duration, cancellationToken);
    }


    private async Task UpdateRoomInfo(int roomId)
    {
        using var scope = serviceScopeFactory.CreateScope();
        using var dbContext = scope.ServiceProvider.GetRequiredService<DyDanmakuDbContext>();
        var roomExists = await dbContext.Rooms.AnyAsync(x => x.RoomId == roomId);
        if (!roomExists)
        {
            var roomUserInfo = await GetAnchorInfo(roomId);
            if (roomUserInfo is not null)
            {
                var roomName = roomUserInfo.Data?.AnchorInfo?.Nickname ?? "Unknown";
                dbContext.Rooms.Add(new Room
                {
                    RoomId = roomId,
                    RoomName = roomName,
                    CreatedAt = DateTimeOffset.UtcNow
                });
                await dbContext.SaveChangesAsync();
                logger.ZLogInformation($"Added new room [{roomName}({roomId})] to database");
            }
        }
    }

    private async Task<RoomUserInfoDto?> GetAnchorInfo(int roomId)
    {
        var url = $"{configuration.GetSection("Douyu:Apis:RoomUserInfoEndpoint").Get<string>()}{roomId}";
        var client = httpClientFactory.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(10);

        try
        {
            var response = await client.GetAsync(url);
            if (response.IsSuccessStatusCode)
            {
                var content = await response.Content.ReadAsStringAsync();
                var roomUserInfoDto = JsonSerializer.Deserialize<RoomUserInfoDto>(content);
                return roomUserInfoDto;
            }
        }
        catch (Exception ex)
        {
            logger.ZLogError($"An error occurred while getting room info for room {roomId}. Exception: {ex}");
        }
        return null;
    }
}

class RoomUserInfoDto
{
    [JsonPropertyName("error")]
    public int Error { get; set; }

    [JsonPropertyName("data")]
    public DataInfo? Data { get; set; }

    [JsonPropertyName("msg")]
    public string? Msg { get; set; }
}

class DataInfo
{
    [JsonPropertyName("userType")]
    public int UserType { get; set; }

    [JsonPropertyName("currAuthStatus")]
    public int CurrAuthStatus { get; set; }

    [JsonPropertyName("ridAuthStatus")]
    public int RidAuthStatus { get; set; }

    [JsonPropertyName("userInfo")]
    public UserInfo? UserInfo { get; set; }

    [JsonPropertyName("anchorInfo")]
    public AnchorInfo? AnchorInfo { get; set; }
}

class UserInfo
{
    [JsonPropertyName("hashId")]
    public string? HashId { get; set; }

    [JsonPropertyName("nickname")]
    public string? Nickname { get; set; }

    [JsonPropertyName("avatar")]
    public string? Avatar { get; set; }
}

class AnchorInfo
{
    [JsonPropertyName("rid")]
    public int Rid { get; set; }

    [JsonPropertyName("nickname")]
    public string? Nickname { get; set; }

    [JsonPropertyName("avatar")]
    public string? Avatar { get; set; }
}