using DyDanmaku.API.Application.Hubs;
using DyDanmaku.API.Application.Interfaces;

using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging.Abstractions;

using Moq;

namespace DyDanmaku.API.Tests;

[TestClass]
public class DyDanmakuHubTests(TestContext testContext)
{
    [TestMethod]
    public async Task JoinRoom_GroupAddFails_DoesNotRegisterSubscription()
    {
        var fixture = new Fixture(testContext.CancellationToken);
        fixture.Groups.Setup(g => g.AddToGroupAsync("connection", "Room_1", testContext.CancellationToken))
            .ThrowsAsync(new IOException("Group failed."));
        await Assert.ThrowsAsync<IOException>(() => fixture.Hub.JoinRoom(1));
        fixture.Push.VerifyNoOtherCalls();
    }

    [TestMethod]
    public async Task JoinRoom_SubscriptionFails_RollsBackGroupAndDoesNotAcknowledge()
    {
        var fixture = new Fixture(testContext.CancellationToken);
        fixture.Push.Setup(p => p.SubscribeAsync(1, "connection", testContext.CancellationToken))
            .ThrowsAsync(new IOException("Subscription failed."));
        await Assert.ThrowsAsync<IOException>(() => fixture.Hub.JoinRoom(1));
        fixture.Groups.Verify(g => g.RemoveFromGroupAsync("connection", "Room_1", CancellationToken.None), Times.Once);
        fixture.Caller.VerifyNoOtherCalls();
    }

    [TestMethod]
    public async Task JoinRoomAndLeaveRoom_ValidRoom_PreserveGroupNamesAndAcknowledgementPayloads()
    {
        var fixture = new Fixture(testContext.CancellationToken);
        await fixture.Hub.JoinRoom(1);
        await fixture.Hub.LeaveRoom(1);
        fixture.Push.Verify(p => p.SubscribeAsync(1, "connection", testContext.CancellationToken), Times.Once);
        fixture.Push.Verify(p => p.UnsubscribeAsync(1, "connection", testContext.CancellationToken), Times.Once);
        fixture.Caller.Verify(c => c.SendCoreAsync("RoomJoined",
            It.Is<object?[]>(args => args.Length == 1 && Equals(args[0], 1)), testContext.CancellationToken), Times.Once);
        fixture.Caller.Verify(c => c.SendCoreAsync("RoomLeft",
            It.Is<object?[]>(args => args.Length == 1 && Equals(args[0], 1)), testContext.CancellationToken), Times.Once);
    }

    [TestMethod]
    public async Task OnDisconnectedAsync_ConnectionAborted_WaitsForCleanupWithoutUsingAbortedToken()
    {
        using var connection = CancellationTokenSource.CreateLinkedTokenSource(testContext.CancellationToken);
        await connection.CancelAsync();
        var fixture = new Fixture(connection.Token);
        var cleanup = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        fixture.Push.Setup(p => p.DisconnectAsync("connection", CancellationToken.None)).Returns(cleanup.Task);
        var disconnecting = fixture.Hub.OnDisconnectedAsync(null);
        Assert.IsFalse(disconnecting.IsCompleted);
        cleanup.SetResult();
        await disconnecting.WaitAsync(TimeSpan.FromSeconds(10), testContext.CancellationToken);
        fixture.Push.Verify(p => p.DisconnectAsync("connection", CancellationToken.None), Times.Once);
        fixture.Groups.VerifyNoOtherCalls();
    }

    private sealed class Fixture
    {
        public Mock<IDanmakuPushService> Push { get; } = new();
        public Mock<IGroupManager> Groups { get; } = new();
        public Mock<ISingleClientProxy> Caller { get; } = new();
        public DyDanmakuHub Hub { get; }

        public Fixture(CancellationToken token)
        {
            var context = new Mock<HubCallerContext>();
            context.SetupGet(c => c.ConnectionId).Returns("connection");
            context.SetupGet(c => c.ConnectionAborted).Returns(token);
            var clients = new Mock<IHubCallerClients>();
            clients.SetupGet(c => c.Caller).Returns(Caller.Object);
            Hub = new DyDanmakuHub(NullLogger<DyDanmakuHub>.Instance, Push.Object)
            {
                Context = context.Object,
                Groups = Groups.Object,
                Clients = clients.Object
            };
        }
    }
}
