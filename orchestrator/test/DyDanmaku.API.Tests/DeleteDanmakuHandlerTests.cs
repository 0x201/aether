using DyDanmaku.API.Application.Commands;
using DyDanmaku.Domain.Entity;
using DyDanmaku.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace DyDanmaku.API.Tests;


[TestClass]
public class DeleteDanmakuHandlerTests(TestContext testContext)
{
    [TestMethod]
    // 0 references
    public async Task Handle_ExistingAndMissingDanmaku_DeletesOnlyExistingRecord()
    {
        await using var db = CreateDb();
        db.Danmakus.Add(new Danmaku { Id = 1, CreatedBy = "test" });
        await db.SaveChangesAsync(testContext.CancellationToken);
        var handler = new DeleteDanmakuHandler(db);

        Assert.IsTrue(await handler.Handle(new DeleteDanmakuCommand(1), testContext.CancellationToken));
        Assert.IsFalse(await handler.Handle(new DeleteDanmakuCommand(1), testContext.CancellationToken));
        Assert.IsEmpty(await db.Danmakus.ToListAsync(testContext.CancellationToken));
    }

    [TestMethod]
    // 0 references
    public async Task Handle_RequestCancelledDuringSave_DoesNotPersistDeletion()
    {
        using var cancellation = CancellationTokenSource.CreateLinkedTokenSource(testContext.CancellationToken);
        var interceptor = new CancelSavingInterceptor(cancellation);
        await using var db = CreateDb(interceptor);
        db.Danmakus.Add(new Danmaku { Id = 1, CreatedBy = "test" });
        await db.SaveChangesAsync(testContext.CancellationToken);
        interceptor.Enabled = true;

        await Assert.ThrowsAsync<OperationCanceledException>(() =>
            new DeleteDanmakuHandler(db).Handle(new DeleteDanmakuCommand(1), cancellation.Token));

        Assert.AreEqual(cancellation.Token, interceptor.SaveToken);
        db.ChangeTracker.Clear();
        Assert.IsNotNull(await db.Danmakus.FindAsync([1], testContext.CancellationToken));
    }

    // 2 references
    private static DyDanmakuDbContext CreateDb(params IInterceptor[] interceptors) =>
        new(new DbContextOptionsBuilder<DyDanmakuDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .AddInterceptors(interceptors)
            .Options);

    // 1 reference
    private sealed class CancelSavingInterceptor(CancellationTokenSource cancellation) : SaveChangesInterceptor
    {
        // 2 references
        public bool Enabled { get; set; }
        // 2 references
        public CancellationToken SaveToken { get; private set; }

        // 0 references
        public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData, InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            if (Enabled)
            {
                SaveToken = cancellationToken;
                cancellation.Cancel();
                cancellationToken.ThrowIfCancellationRequested();
            }
            return ValueTask.FromResult(result);
        }
    }
}