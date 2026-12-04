using Aether.Shared.Utils;

namespace DyDanmaku.API.Application.Queries;

public class DanmakuQueries(
    DyDanmakuDbContext dbContext,
    IConnectionMultiplexer cache,
    ILogger<DanmakuQueries> logger) : IDanmakuQueries
{
    public async Task<Result<IReadOnlyList<WordFrequency>>> GetAnalysisData(DanmakuAnalysisRequest request, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        IReadOnlyList<WordFrequency> wordFrequencies = [];
        var cacheKey = GenerateCacheKey("danmaku_analysis", request.StartTime, request.EndTime, request.RoomId);
        var cacheValue = await cache.GetDatabase().StringGetAsync(cacheKey).WaitAsync(cancellationToken);

        if (cacheValue.HasValue)
        {
            var cachedAnalysis = DanmakuAnalysisParser.DeserializeCachedAnalysis(cacheValue.ToString());
            if (cachedAnalysis is not null && cachedAnalysis.Frequencies is not null)
            {
                wordFrequencies = DanmakuAnalysisParser.ParseFrequencies(cachedAnalysis.Frequencies, request.TopN);
                return Result<IReadOnlyList<WordFrequency>>.Success(wordFrequencies);
            }
        }

        var danmakuAnalysis = await dbContext.DanmakuAnalyses
            .AsNoTracking()
            .WhereIf(request.StartTime.HasValue, x => x.StartTime >= request.StartTime)
            .WhereIf(request.EndTime.HasValue, x => x.EndTime <= request.EndTime)
            .WhereIf(request.RoomId.HasValue, x => x.RoomId == request.RoomId)
            .WhereIf(!request.RoomId.HasValue, x => x.RoomId == null)
            .OrderByDescending(x => x.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        if (danmakuAnalysis is not null)
        {
            try
            {
                wordFrequencies = string.IsNullOrEmpty(danmakuAnalysis.Frequencies)
                    ? []
                    : DanmakuAnalysisParser.ParseFrequencies(danmakuAnalysis.Frequencies, request.TopN);
            }
            catch (JsonException ex)
            {
                logger.ZLogError($"An error occurred while deserializing word frequencies. Exception: {ex}");
            }
            catch (Exception ex)
            {
                logger.ZLogError($"An error occurred while parsing word frequencies. Exception: {ex}");
            }
        }

        var res = Result<IReadOnlyList<WordFrequency>>.Success(wordFrequencies);
        return res;
    }

    public async Task<PagedListResult<CaptureJobDto>> GetPagedCaptureJobs(CaptureJobRequest request, CancellationToken cancellationToken = default)
    {
        var jobsQuery = dbContext.CaptureJobs.AsNoTracking()
            .WhereIf(!string.IsNullOrEmpty(request.Status), x => x.Status == request.Status)
            .WhereIf(request.RoomId.HasValue, x => x.RoomId == request.RoomId)
            .WhereIf(request.StartTime.HasValue, x => x.StartTime >= request.StartTime)
            .WhereIf(request.EndTime.HasValue, x => x.StartTime <= request.EndTime);

        var query = jobsQuery.LeftJoin(
            dbContext.Rooms.AsNoTracking(),
            job => job.RoomId,
            room => room.RoomId,
            (job, room) => new { job, room });

        var totalCount = await query.CountAsync(cancellationToken);

        if (!string.IsNullOrEmpty(request.Sorter))
        {
            var dynamicSortExpression = MapSorterForCaptureJob(request.Sorter);
            query = query.OrderBy(dynamicSortExpression);
        }
        else
        {
            query = query.OrderByDescending(x => x.job.Id);
        }

        var jobs = await query
            .PagedBy(request.Page, request.PageSize)
            .ToListAsync(cancellationToken);

        var res = PagedListResult<CaptureJobDto>.Success(CaptureJobMapping.MapToDtos([..jobs.Select(j => (j.job, j.room))]), totalCount);
        return res;
    }

    public async Task<PagedListResult<DanmakuWithRoom>> GetPagedList(DanmakuRequest request, CancellationToken cancellationToken = default)
    {
        var query = dbContext.Danmakus
                .AsNoTracking()
                .WhereIf(!string.IsNullOrEmpty(request.UserName), d => d.UserName!.Equals(request.UserName!))
                .WhereIf(!string.IsNullOrEmpty(request.Content), d => d.Content!.Equals(request.Content!))
                .WhereIf(request.RoomId.HasValue, d => d.RoomId == request.RoomId)
                .WhereIf(request.StartTime.HasValue, d => d.CreatedAt >= request.StartTime)
                .WhereIf(request.EndTime.HasValue, d => d.CreatedAt <= request.EndTime)
                .Join(
                    dbContext.Rooms.AsNoTracking(),
                    d => d.RoomId,
                    r => r.RoomId,
                    (danmaku, room) => new { danmaku, room });

        var totalCount = await query.CountAsync(cancellationToken);

        if (!string.IsNullOrEmpty(request.Sorter))
        {
            var dynamicSortExpression = MapSorterForDanmaku(request.Sorter);
            query = query.OrderBy(dynamicSortExpression);
        }
        else
        {
            query = query.OrderByDescending(x => x.danmaku.Id);
        }

        var danmakus = await query
            .PagedBy(request.Page, request.PageSize)
            .ToListAsync(cancellationToken);

        var res = PagedListResult<DanmakuWithRoom>.Success(DanmakuMapping.MapToWithRoomDtos([.. danmakus.Select(d => (d.danmaku, d.room))]), totalCount);
        return res;
    }

    public async Task<PagedListResult<RoomDto>> GetPagedRooms(RoomRequest request, CancellationToken cancellationToken = default)
    {
        var query = dbContext.Rooms
                .AsNoTracking()
                .WhereIf(!string.IsNullOrEmpty(request.RoomName), d => d.RoomName!.Contains(request.RoomName!))
                .WhereIf(request.RoomId.HasValue, d => d.RoomId == request.RoomId);

        var totalCount = await query.CountAsync(cancellationToken);

        if (!string.IsNullOrEmpty(request.Sorter))
        {
            query = query.OrderBy(request.Sorter);
        }
        else
        {
            query = query.OrderBy(x => x.Id);
        }

        var rooms = await query
            .PagedBy(request.Page, request.PageSize)
            .ToListAsync(cancellationToken);

        var res = PagedListResult<RoomDto>.Success(RoomMapping.MapToDtos(rooms), totalCount);
        return res;
    }

    public async Task<Result<DanmakuStats>> GetDanmakuStats(DanmakuAnalysisRequest request, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var cacheKey = FormattableString.Invariant(
            $"danmaku_stats:v2:{request.StartTime?.UtcTicks}:{request.EndTime?.UtcTicks}:{request.RoomId}:{request.TopN.GetValueOrDefault(20)}");

        var cacheValue = await cache.GetDatabase().StringGetAsync(cacheKey).WaitAsync(cancellationToken);

        if (cacheValue.HasValue)
        {
            var cachedStats = JsonSerializer.Deserialize(cacheValue.ToString(), DanmakuJsonSerializerContext.Default.DanmakuStats);
            if (cachedStats is not null)
                return Result<DanmakuStats>.Success(cachedStats);
        }

        var totalCount = await dbContext.Danmakus
            .AsNoTracking()
            .WhereIf(request.StartTime.HasValue, x => x.CreatedAt >= request.StartTime)
            .WhereIf(request.EndTime.HasValue, x => x.CreatedAt <= request.EndTime)
            .WhereIf(request.RoomId.HasValue, x => x.RoomId == request.RoomId)
            .CountAsync(cancellationToken);

        var uniqueUsers = await dbContext.Danmakus
            .AsNoTracking()
            .WhereIf(request.StartTime.HasValue, x => x.CreatedAt >= request.StartTime)
            .WhereIf(request.EndTime.HasValue, x => x.CreatedAt <= request.EndTime)
            .WhereIf(request.RoomId.HasValue, x => x.RoomId == request.RoomId)
            .GroupBy(x => x.UserId)
            .CountAsync(cancellationToken);

        var topUsers = await dbContext.Danmakus
            .AsNoTracking()
            .WhereIf(request.StartTime.HasValue, x => x.CreatedAt >= request.StartTime)
            .WhereIf(request.EndTime.HasValue, x => x.CreatedAt <= request.EndTime)
            .WhereIf(request.RoomId.HasValue, x => x.RoomId == request.RoomId)
            .GroupBy(x => new { x.UserId, x.UserName })
            .Select(x => new TopUser
            {
                UserName = x.Key.UserName,
                Count = x.Count()
            })
            .OrderByDescending(x => x.Count)
            .Take(request.TopN.GetValueOrDefault(20))
            .ToListAsync(cancellationToken);

        var danmakusForHourlyDistribution = await dbContext.Danmakus
            .AsNoTracking()
            .WhereIf(request.StartTime.HasValue, x => x.CreatedAt >= request.StartTime)
            .WhereIf(request.EndTime.HasValue, x => x.CreatedAt <= request.EndTime)
            .WhereIf(request.RoomId.HasValue, x => x.RoomId == request.RoomId)
            .Select(x => x.CreatedAt)
            .ToListAsync(cancellationToken);

        var hourlyDistributions = danmakusForHourlyDistribution
            .GroupBy(x => x.ToLocalTime().Hour)
            .Select(x => new HourlyDistribution
            {
                Hour = x.Key,
                Count = x.Count()
            })
            .OrderBy(x => x.Hour)
            .ToList();

        var topRoomsQuery = dbContext.Danmakus
            .AsNoTracking()
            .WhereIf(request.StartTime.HasValue, x => x.CreatedAt >= request.StartTime)
            .WhereIf(request.EndTime.HasValue, x => x.CreatedAt <= request.EndTime)
            .GroupBy(x => new { x.RoomId })
            .Select(x => new
            {
                x.Key.RoomId,
                Count = x.Count(),
            });
        var topRooms = await topRoomsQuery
            .Join(
                dbContext.Rooms.AsNoTracking(),
                d => d.RoomId,
                r => r.RoomId,
                (d, r) => new TopRoom
                {
                    RoomId = d.RoomId.GetValueOrDefault(),
                    Count = d.Count,
                    RoomName = r.RoomName,
                }
            )
            .OrderByDescending(x => x.Count)
            .Take(request.TopN.GetValueOrDefault(20))
            .ToListAsync(cancellationToken);

        var stats = new DanmakuStats
        {
            TotalCount = totalCount,
            UniqueUsers = uniqueUsers,
            TopUsers = topUsers,
            HourlyDistributions = hourlyDistributions,
            TopRooms = topRooms,
        };

        cancellationToken.ThrowIfCancellationRequested();
        await cache.GetDatabase().StringSetAsync(
            key: cacheKey,
            value: JsonSerializer.Serialize(stats, DanmakuJsonSerializerContext.Default.DanmakuStats),
            expiry: TimeSpan.FromHours(1)).WaitAsync(cancellationToken);


        var res = Result<DanmakuStats>.Success(stats);
        return res;
    }

    public async Task<Result<DataCount>> GetDanmakuCount(CancellationToken cancellationToken = default)
    {
        var danamkuCount = await dbContext.Danmakus.AsNoTracking().CountAsync(cancellationToken);
        var roomCount = await dbContext.Rooms.AsNoTracking().CountAsync(cancellationToken);
        var userCount = await dbContext.Danmakus.AsNoTracking().Select(d => d.UserId).Distinct().CountAsync(cancellationToken);
        var res = new DataCount(danamkuCount, roomCount, userCount);
        return Result<DataCount>.Success(res);
    }

    public async Task<Result<CaptureJobDto>> GetActiveJob(int roomId, CancellationToken cancellationToken = default)
    {
        var job = await dbContext.CaptureJobs
            .AsNoTracking()
            .FirstOrDefaultAsync(j => j.RoomId == roomId &&
                (j.Status == JobStatus.Running.ToString() || j.Status == JobStatus.Stopping.ToString()), cancellationToken);

        var dto = job is null ? null : new CaptureJobDto(
            job.Id,
            job.RoomId,
            job.Duration,
            job.Status,
            job.StartTime.ToString("yyyy-MM-ddTHH:mm:ssZ"),
            job.EndTime?.ToString("yyyy-MM-ddTHH:mm:ssZ"),
            job.CreatedAt.ToString("yyyy-MM-ddTHH:mm:ssZ"),
            job.FailureReason
        );
        if (dto is null)
        {
            return Result<CaptureJobDto>.Failure(HttpStatusCode.NotFound, "No active job found", null);
        }
        return Result<CaptureJobDto>.Success(dto);
    }

    private static class DanmakuAnalysisParser
    {
        public static DanmakuAnalysis? DeserializeCachedAnalysis(string json) =>
            JsonSerializer.Deserialize(json, DanmakuJsonSerializerContext.Default.DanmakuAnalysis);

        public static List<WordFrequency> ParseFrequencies(string frequenciesJson, int? topN)
        {
            using var jsonDoc = JsonDocument.Parse(frequenciesJson);
            var jsonArray = jsonDoc.RootElement;

            if (jsonArray.ValueKind != JsonValueKind.Array)
                return [];
            var count = topN.GetValueOrDefault(20);
            var result = new List<WordFrequency>(count);

            foreach (var item in jsonArray.EnumerateArray().Take(count))
            {
                if (item.GetArrayLength() >= 2)
                {
                    var word = item[0].GetString() ?? string.Empty;
                    var wordCount = item[1].GetInt32();

                    result.Add(new WordFrequency
                    {
                        Word = word,
                        Count = wordCount
                    });
                }
            }
            return result;
        }
    }


    static string GenerateCacheKey(string keyPrefix, DateTimeOffset? startDateTime, DateTimeOffset? endDateTime, int? roomId)
    {
        var dateFormat = "yyyy_MM_dd_HH_mm_ss";
        var roomIdStr = roomId.HasValue ? roomId.ToString() : "All";
        var cacheKey = $"{keyPrefix}:{startDateTime?.ToString(dateFormat)}:{endDateTime?.ToString(dateFormat)}:{roomIdStr}";
        return cacheKey;
    }

    private static string MapSorterForCaptureJob(string sortExpression)
    {
        var fieldMappings = new Dictionary<string, string>
        {
            { "id", "job.Id" },
            { "roomid", "job.RoomId" },
            { "status", "job.Status" },
            { "starttime", "job.StartTime" },
            { "endtime", "job.EndTime" },
            { "duration", "job.Duration" },
            { "createdat", "job.CreatedAt" },
            { "roomname", "room.RoomName" }
        };

        return SortingHelper.ProcessSortExpression(sortExpression, fieldMappings);
    }

    private static string MapSorterForDanmaku(string sortExpression)
    {
        var fieldMappings = new Dictionary<string, string>
        {
            {"id", "danmaku.Id"},
            {"username", "danmaku.UserName"},
            {"content", "danmaku.Content"},
            {"fanmedalname", "danmaku.FanMedalName"},
            {"fanmedallevel", "danmaku.FanMedalLevel"},
            {"userlevel", "danmaku.UserLevel"},
            {"roomname", "room.RoomName"},
            {"createdat", "danmaku.CreatedAt"},
        };

        return SortingHelper.ProcessSortExpression(sortExpression, fieldMappings);
    }
}
