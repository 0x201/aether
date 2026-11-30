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
public class DyDanmakuQueriesTests(TestContext testContext)
{
    [TestMethod]
    public async Task GetDanmakuStats_DifferentTopN_DoesNotReuseTruncatedResult()
    {
        await using var fixture = await Fixture.CreateAsync(testContext);
        var first = await fixture.Queries.GetDanmakuStats(new DanmakuAnalysisRequest { TopN = 1 }, testContext.CancellationToken);
        var second = await fixture.Queries.GetDanmakuStats(new DanmakuAnalysisRequest { TopN = 2 }, testContext.CancellationToken);
        Assert.IsNotNull(first.Data);
        Assert.IsNotNull(second.Data);
        CollectionAssert.AreEqual(new[] { "user1" }, first.Data.TopUsers.Select(u => u.UserName).ToArray());
        CollectionAssert.AreEqual(new[] { "user1", "user2" }, second.Data.TopUsers.Select(u => u.UserName).ToArray());
        CollectionAssert.AreEqual(new[] { 1 }, first.Data.TopRooms.Select(r => r.RoomId).ToArray());
        CollectionAssert.AreEqual(new[] { 1, 2 }, second.Data.TopRooms.Select(r => r.RoomId).ToArray());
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
        Assert.IsEmpty(second.Data.TopUsers);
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

        private Fixture()
        {
            var values = new Dictionary<string, RedisValue>();
            var database = new Mock<IDatabase>();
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
