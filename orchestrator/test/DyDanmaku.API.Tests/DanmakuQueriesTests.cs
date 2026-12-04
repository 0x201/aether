using System.Net;
using System.Text.Json;
using DyDanmaku.API.Application.Enums;
using DyDanmaku.API.Application.Models;
using DyDanmaku.API.Application.Queries;
using DyDanmaku.Domain.Entity;
using DyDanmaku.Infrastructure;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

using Moq;

using StackExchange.Redis;

namespace DyDanmaku.API.Tests;

[TestClass]
public class DanmakuQueriesTests(TestContext testContext)
{
    [TestMethod]
    public async Task GetAnalysisData_StoredFrequencies_MapsAndAppliesTopN()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        fixture.Db.DanmakuAnalyses.Add(new DanmakuAnalysis
        {
            StartTime = fixture.Now,
            EndTime = fixture.Now,
            Frequencies = "[[\"first\",3],[\"second\",2]]",
            CreatedBy = "test"
        });
        await fixture.Db.SaveChangesAsync(testContext.CancellationToken);

        var result = await fixture.Queries.GetAnalysisData(
            new DanmakuAnalysisRequest { TopN = 1 }, testContext.CancellationToken);

        Assert.AreEqual(HttpStatusCode.OK, result.Status);
        var frequencies = result.Data;
        Assert.IsNotNull(frequencies);
        Assert.AreEqual("first", frequencies.Single().Word);
        Assert.AreEqual(3, frequencies.Single().Count);
    }

    [TestMethod]
    public async Task GetAnalysisData_MalformedStoredFrequencies_PreservesEmptySuccessFallback()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        fixture.Db.DanmakuAnalyses.Add(new DanmakuAnalysis
        {
            StartTime = fixture.Now,
            EndTime = fixture.Now,
            Frequencies = "{malformed",
            CreatedBy = "test"
        });
        await fixture.Db.SaveChangesAsync(testContext.CancellationToken);

        var result = await fixture.Queries.GetAnalysisData(
            new DanmakuAnalysisRequest(), testContext.CancellationToken);

        Assert.AreEqual(HttpStatusCode.OK, result.Status);
        Assert.IsEmpty(result.Data!);
    }

    [TestMethod]
    public async Task GetAnalysisData_CachedFrequencies_UsesSameFrequencyParser()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        var cachedAnalysis = new DanmakuAnalysis { Frequencies = "[[\"cached\",4],[\"ignored\",1]]" };
        var serialized = JsonSerializer.Serialize(
            cachedAnalysis, DanmakuJsonSerializerContext.Default.DanmakuAnalysis);
        fixture.Database.Setup(database => database.StringGetAsync(
            It.IsAny<RedisKey>(), It.IsAny<CommandFlags>()))
            .ReturnsAsync((RedisValue)serialized);

        var result = await fixture.Queries.GetAnalysisData(
            new DanmakuAnalysisRequest { TopN = 1 }, testContext.CancellationToken
        );

        Assert.AreEqual(HttpStatusCode.OK, result.Status);
        var frequencies = result.Data;
        Assert.IsNotNull(frequencies);
        Assert.AreEqual("cached", frequencies.Single().Word);
        Assert.AreEqual(4, frequencies.Single().Count);
    }

    [TestMethod]
    [DataRow(false)]
    [DataRow(true)]
    public async Task GetCachedData_RequestAlreadyCancelled_DoesNotReadCache(bool stats)
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        using var cancellation = new CancellationTokenSource();
        cancellation.Cancel();
        fixture.Database.Invocations.Clear();

        await Assert.ThrowsAsync<OperationCanceledException>(async () =>
        {
            if (stats)
                await fixture.Queries.GetDanmakuStats(new DanmakuAnalysisRequest(), cancellation.Token);
            else
                await fixture.Queries.GetAnalysisData(new DanmakuAnalysisRequest(), cancellation.Token);
        });

        fixture.Database.VerifyNoOtherCalls();
    }

    [TestMethod]
    [DataRow(false)]
    [DataRow(true)]
    public async Task GetCachedData_RequestCancelledDuringRead_StopsWaitingForCache(bool stats)
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        var pending = new TaskCompletionSource<RedisValue>(TaskCreationOptions.RunContinuationsAsynchronously);
        fixture.Database.Setup(d => d.StringGetAsync(It.IsAny<RedisKey>(), It.IsAny<CommandFlags>()))
            .Returns(pending.Task);
        using var cancellation = new CancellationTokenSource();
        Task query = stats
            ? fixture.Queries.GetDanmakuStats(new DanmakuAnalysisRequest(), cancellation.Token)
            : fixture.Queries.GetAnalysisData(new DanmakuAnalysisRequest(), cancellation.Token);
        cancellation.Cancel();
        try
        {
            await Assert.ThrowsAsync<OperationCanceledException>(() =>
                query.WaitAsync(TimeSpan.FromSeconds(10), testContext.CancellationToken));
        }
        finally
        {
            pending.TrySetResult(RedisValue.Null);
            try
            {
                await query;
            }
            catch (OperationCanceledException) when (cancellation.IsCancellationRequested)
            {
            }
        }
    }

    [TestMethod]
    public async Task GetDanmakuStats_RequestCancelledDuringWrite_StopsWaitingForCache()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        var pending = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        var writing = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        fixture.Database.Setup(d => d.StringSetAsync(It.IsAny<RedisKey>(), It.IsAny<RedisValue>(),
            It.IsAny<Expiration>(), It.IsAny<ValueCondition>(), It.IsAny<CommandFlags>()))
            .Returns(() =>
            {
                writing.TrySetResult();
                return pending.Task;
            });
        using var cancellation = new CancellationTokenSource();
        var query = fixture.Queries.GetDanmakuStats(new DanmakuAnalysisRequest(), cancellation.Token);
        try
        {
            await writing.Task.WaitAsync(TimeSpan.FromSeconds(10), testContext.CancellationToken);
            cancellation.Cancel();
            await Assert.ThrowsAsync<OperationCanceledException>(() => query.WaitAsync(TimeSpan.FromSeconds(10), testContext.CancellationToken));
        }
        finally
        {
            pending.TrySetResult(true);
            try
            {
                await query;
            }
            catch (OperationCanceledException) when (cancellation.IsCancellationRequested)
            {
            }
        }
    }

    [TestMethod]
    public async Task GetPagedCaptureJobs_MissingRoom_PreservesTotalPagingAndRoomFilter()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        fixture.Db.CaptureJobs.AddRange(
            new CaptureJob
            {
                Id = 11,
                RoomId = 99,
                Duration = 120,
                Status = JobStatus.Failed.ToString(),
                StartTime = fixture.Now,
                FailureReason = "Preparation:IOException",
                CreatedBy = "test"
            },
            new CaptureJob
            {
                Id = 12,
                RoomId = 1,
                Duration = 120,
                Status = JobStatus.Failed.ToString(),
                StartTime = fixture.Now,
                FailureReason = "Capture:IOException",
                CreatedBy = "test"
            },
            new CaptureJob
            {
                Id = 13,
                RoomId = 1,
                Duration = 120,
                Status = JobStatus.Completed.ToString(),
                StartTime = fixture.Now,
                CreatedBy = "test"
            });
        await fixture.Db.SaveChangesAsync(testContext.CancellationToken);

        var first = await fixture.Queries.GetPagedCaptureJobs(new CaptureJobRequest
        {
            Status = JobStatus.Failed.ToString(),
            Page = 1,
            PageSize = 1
        }, testContext.CancellationToken);
        var second = await fixture.Queries.GetPagedCaptureJobs(new CaptureJobRequest
        {
            Status = JobStatus.Failed.ToString(),
            Page = 2,
            PageSize = 1
        }, testContext.CancellationToken);
        Assert.AreEqual(2, first.Total);
        Assert.AreEqual(2, second.Total);
        Assert.AreEqual(12, first.Data.Single().Id);
        Assert.AreEqual("room1", first.Data.Single().RoomName);
        Assert.AreEqual(11, second.Data.Single().Id);
        Assert.IsNull(second.Data.Single().RoomName);
        Assert.AreEqual("Preparation:IOException", second.Data.Single().FailureReason);

        var filtered = await fixture.Queries.GetPagedCaptureJobs(new CaptureJobRequest
        {
            RoomId = 99,
            Status = JobStatus.Failed.ToString(),
            Page = 1,
            PageSize = 10
        }, testContext.CancellationToken);
        Assert.AreEqual(1, filtered.Total);
        Assert.AreEqual(11, filtered.Data.Single().Id);

        foreach (var sorter in new[] { "roomName asc", "roomName desc" })
        {
            var sorted = await fixture.Queries.GetPagedCaptureJobs(new CaptureJobRequest
            {
                Status = JobStatus.Failed.ToString(),
                Sorter = sorter,
                Page = 1,
                PageSize = 10
            }, testContext.CancellationToken);
            Assert.AreEqual(2, sorted.Total);
            Assert.AreSequenceEqual([11, 12], [.. sorted.Data.Select(job => job.Id)], Microsoft.VisualStudio.TestTools.UnitTesting.SequenceOrder.InAnyOrder);
            Assert.IsNull(sorted.Data.Single(job => job.Id == 11).RoomName);
        }
    }

    [TestMethod]
    public async Task GetDanmakuStats_DifferentTopN_DoesNotReuseTruncatedResult()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        var first = await fixture.Queries.GetDanmakuStats(new DanmakuAnalysisRequest { TopN = 1 }, testContext.CancellationToken);
        var second = await fixture.Queries.GetDanmakuStats(new DanmakuAnalysisRequest { TopN = 2 }, testContext.CancellationToken);
        Assert.IsNotNull(first.Data);
        Assert.IsNotNull(second.Data);
        Assert.AreSequenceEqual(["user1"], first.Data.TopUsers.Select(u => u.UserName).ToArray());
        Assert.AreSequenceEqual(["user1", "user2"], second.Data.TopUsers.Select(u => u.UserName).ToArray());
        Assert.AreSequenceEqual([1], [.. first.Data.TopRooms.Select(r => r.RoomId)]);
        Assert.AreSequenceEqual([1, 2], [.. second.Data.TopRooms.Select(r => r.RoomId)]);
    }

    [TestMethod]
    [DataRow(1, 6, 2)]
    [DataRow(null, 10, 4)]
    public async Task GetDanmakuStats_TimeAndRoomFilters_PreservesMetricScope(
        int? roomId, int expectedTotal, int expectedUsers
    )
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        var start = fixture.Now.AddMilliseconds(200);
        var end = fixture.Now.AddMilliseconds(400);
        fixture.Db.Danmakus.AddRange(
            new Danmaku
            {
                RoomId = 1, UserId = "boundary", UserName = "boundary",
                CreatedAt = end, CreatedBy = "test"
            },
            new Danmaku
            {
                RoomId = 1, UserId = "before", UserName = "before",
                CreatedAt = start.AddTicks(-1), CreatedBy = "test"
            },
            new Danmaku
            {
                RoomId = 1, UserId = "after", UserName = "after",
                CreatedAt = end.AddTicks(1), CreatedBy = "test"
            }
        );
        await fixture.Db.SaveChangesAsync(testContext.CancellationToken);

        var result = await fixture.Queries.GetDanmakuStats(new DanmakuAnalysisRequest
        {
            RoomId = roomId, StartTime = start, EndTime = end
        }, testContext.CancellationToken);

        Assert.AreEqual(HttpStatusCode.OK, result.Status);
        var stats = result.Data;
        Assert.IsNotNull(stats);
        Assert.AreEqual(expectedTotal, stats.TotalCount);
        Assert.AreEqual(expectedUsers, stats.UniqueUsers);
        string[]? expectedTopUsers = roomId.HasValue
            ? ["user1:5", "boundary:1"]
            : ["user1:5", "user2:3", "user3:1", "boundary:1" ];

        Assert.AreSequenceEqual(expectedTopUsers, [.. stats.TopUsers.Select(user => $"{user.UserName}:{user.Count}")], SequenceOrder.InAnyOrder);
        Assert.AreEqual(expectedTotal, stats.HourlyDistributions.Sum(hour => hour.Count));
        Assert.IsTrue(stats.HourlyDistributions.All(hour => hour.Hour == start.ToLocalTime().Hour || hour.Hour == end.ToLocalTime().Hour));
        Assert.AreSequenceEqual(["1:6", "2:3", "3:1"], [.. stats.TopRooms.Select(room => $"{room.RoomId}:{room.Count}")]);
    }

    [TestMethod]
    public async Task GetDanmakuStats_SubSecondTimeFilters_DoNotCollide()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        var first = await fixture.Queries.GetDanmakuStats(
            new DanmakuAnalysisRequest { StartTime = fixture.Now.AddMilliseconds(100) }, testContext.CancellationToken);
        var second = await fixture.Queries.GetDanmakuStats(
            new DanmakuAnalysisRequest { StartTime = fixture.Now.AddMilliseconds(300) }, testContext.CancellationToken);
        Assert.IsNotNull(first.Data);
        Assert.IsNotNull(second.Data);
        Assert.AreEqual(9, first.Data.TotalCount);
        Assert.AreEqual(0, second.Data.TotalCount);
        Assert.AreEqual(0, second.Data.UniqueUsers);
        Assert.IsEmpty(second.Data.TopUsers);
        Assert.IsEmpty(second.Data.HourlyDistributions);
        Assert.IsEmpty(second.Data.TopRooms);
    }

    [TestMethod]
    public async Task GetDanmakuStats_EquivalentOffsetsAndDefaultTopN_ReuseSameCachedResult()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        var first = await fixture.Queries.GetDanmakuStats(new DanmakuAnalysisRequest
        {
            StartTime = fixture.Now.AddDays(-1),
            EndTime = fixture.Now.AddDays(1),
            TopN = null
        }, testContext.CancellationToken);
        await fixture.Db.DisposeAsync();
        var second = await fixture.Queries.GetDanmakuStats(new DanmakuAnalysisRequest
        {
            StartTime = fixture.Now.AddDays(-1).ToOffset(TimeSpan.FromHours(8)),
            EndTime = fixture.Now.AddDays(1).ToOffset(TimeSpan.FromHours(8)),
            TopN = 20
        }, testContext.CancellationToken);
        Assert.IsNotNull(first.Data);
        Assert.IsNotNull(second.Data);
        Assert.AreEqual(first.Data.TotalCount, second.Data.TotalCount);
    }

    private sealed class Fixture : IAsyncDisposable
    {
        public DateTimeOffset Now { get; } = DateTimeOffset.UtcNow;
        public DyDanmakuDbContext Db { get; } = new(new DbContextOptionsBuilder<DyDanmakuDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        public DanmakuQueries Queries { get; }
        public Mock<IDatabase> Database { get; } = new();

        private Fixture()
        {
            var values = new Dictionary<string, RedisValue>();
            var database = Database;
            database.Setup(d => d.StringGetAsync(It.IsAny<RedisKey>(), It.IsAny<CommandFlags>()))
                .Returns((RedisKey key, CommandFlags _) =>
                    Task.FromResult(values.GetValueOrDefault(key.ToString(), RedisValue.Null)));
            database.Setup(d => d.StringSetAsync(It.IsAny<RedisKey>(), It.IsAny<RedisValue>(),
                It.IsAny<Expiration>(), It.IsAny<ValueCondition>(), It.IsAny<CommandFlags>()))
                .Returns((RedisKey key, RedisValue value, Expiration _, ValueCondition _, CommandFlags _) =>
                {
                    values[key.ToString()] = value;
                    return Task.FromResult(true);
                });
            var cache = new Mock<IConnectionMultiplexer>();
            cache.Setup(c => c.GetDatabase(It.IsAny<int>(), It.IsAny<object?>())).Returns(database.Object);
            Queries = new DanmakuQueries(Db, cache.Object, NullLogger<DanmakuQueries>.Instance);
        }

        public static async Task<Fixture> CreateAsync(TestContext context)
        {
            var fixture = new Fixture();
            for (var room = 1; room <= 3; room++)
            {
                fixture.Db.Rooms.Add(new Room { RoomId = room, RoomName = $"room{room}", CreatedBy = "test" });
                for (var i = 0; i < 7 - room * 2; i++)
                {
                    fixture.Db.Danmakus.Add(new Danmaku
                    {
                        RoomId = room,
                        UserId = $"user{room}",
                        UserName = $"user{room}",
                        CreatedAt = fixture.Now.AddMilliseconds(200),
                        CreatedBy = "test"
                    });
                }
            }
            await fixture.Db.SaveChangesAsync(context.CancellationToken);
            return fixture;
        }

        public ValueTask DisposeAsync() => Db.DisposeAsync();
    }
}
