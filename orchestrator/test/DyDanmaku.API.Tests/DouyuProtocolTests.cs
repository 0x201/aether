
using System.Buffers.Binary;
using System.Text;
using DyDanmaku.API.Application.Services;

namespace DyDanmaku.API.Tests;

[TestClass]
public class DouyuProtocolTests
{
    [TestMethod]
    public void Encode_UnicodeAndEscapes_WritesExpectedWireHeaderAndUtf8Payload()
    {
        const string message = "type@=chatmsg/txt@=\u4F60\u597D@sworld@A/";
        var packet = DouyuProtocol.Encode(message);
        var text = Encoding.UTF8.GetBytes(message + '\0');

        Assert.AreEqual((uint)(text.Length + 8), BinaryPrimitives.ReadUInt32LittleEndian(packet));
        Assert.AreEqual((uint)(text.Length + 8), BinaryPrimitives.ReadUInt32LittleEndian(packet.AsSpan(4)));
        Assert.AreEqual((ushort)689, BinaryPrimitives.ReadUInt16LittleEndian(packet.AsSpan(8)));
        Assert.AreEqual(0, packet[10]);
        Assert.AreEqual(0, packet[11]);
        Assert.AreSequenceEqual(text, packet[12..]);
    }

    [TestMethod]
    // 0 references
    public void TryReadFrame_FragmentedHeaderOrPayload_DoesNotConsumeUntilComplete()
    {
        var packet = ServerPacket("type@=chatmsg/txt@=hello/");
        for (var length = 0; length < packet.Length; length++)
        {
            Assert.IsFalse(DouyuProtocol.TryReadFrame(packet.AsSpan(0, length), out _, out var consumed));
            Assert.AreEqual(0, consumed);
        }

        Assert.IsTrue(DouyuProtocol.TryReadFrame(packet, out var payload, out var completeLength));
        Assert.AreEqual("type@=chatmsg/txt@=hello/", Encoding.UTF8.GetString(payload));
        Assert.AreEqual(packet.Length, completeLength);
    }

    [TestMethod]
    // 0 references
    public void TryReadFrame_CoalescedPacketsAndPartialTail_ConsumesOnlyCompletePackets()
    {
        var first = ServerPacket("type@=mrkl/");
        var second = ServerPacket("type@=chatmsg/txt@=hello/");
        var data = first.Concat(second).Concat(first.Take(3)).ToArray();

        Assert.IsTrue(DouyuProtocol.TryReadFrame(data, out var payload, out var consumed));
        Assert.AreEqual("type@=mrkl/", Encoding.UTF8.GetString(payload));
        Assert.AreEqual(first.Length, consumed);
        Assert.IsTrue(DouyuProtocol.TryReadFrame(data.AsSpan(consumed), out payload, out var next));
        Assert.AreEqual("type@=chatmsg/txt@=hello/", Encoding.UTF8.GetString(payload));
        Assert.AreEqual(second.Length, next);
        Assert.IsFalse(DouyuProtocol.TryReadFrame(data.AsSpan(consumed + next), out _, out next));
        Assert.AreEqual(0, next);
    }

    [TestMethod]
    [DataRow(0u)]
    [DataRow(8u)]
    [DataRow(4294967292u)]
    [DataRow(uint.MaxValue)]
    [DataRow(1048573u)]
    // 0 references
    public void TryReadFrame_InvalidLength_ThrowsWithoutWaitingForPayload(uint length)
    {
        var header = new byte[4];
        BinaryPrimitives.WriteUInt32LittleEndian(header, length);
        Assert.Throws<InvalidDataException>(() => DouyuProtocol.TryReadFrame(header, out _, out _));
    }

    [TestMethod]
    // 0 references
    public void TryReadFrame_DuplicateLengthMismatch_ThrowsBeforePayloadArrives()
    {
        var header = new byte[8];
        BinaryPrimitives.WriteUInt32LittleEndian(header, 100);
        BinaryPrimitives.WriteUInt32LittleEndian(header.AsSpan(4), 99);
        Assert.Throws<InvalidDataException>(() => DouyuProtocol.TryReadFrame(header, out _, out _));
    }

    [TestMethod]
    // 0 references
    public void TryReadFrame_MissingTerminator_RejectsMalformedPacket()
    {
        var packet = ServerPacket("type@=chatmsg/txt@=hello/");
        packet[^1] = 1;
        Assert.Throws<InvalidDataException>(() => DouyuProtocol.TryReadFrame(packet, out _, out _));
    }

    [TestMethod]
    // 0 references
    public void TryReadFrame_MaximumPacket_AcceptsBoundaryAndRejectsOversizedEncoding()
    {
        var packet = ServerPacket(new string('x', DouyuProtocol.MaximumPacketLength - 13));
        Assert.IsTrue(DouyuProtocol.TryReadFrame(packet, out _, out var consumed));
        Assert.AreEqual(packet.Length, consumed);
        Assert.Throws<InvalidDataException>(() =>
            DouyuProtocol.Encode(new string('x', DouyuProtocol.MaximumPacketLength - 12)));
    }

    [TestMethod]
    // 0 references
    public void ParseChatMessages_MultipleMessagesAndEscapes_PreservesEveryChatAndIgnoresControl()
    {
        var timestamp = DateTimeOffset.UnixEpoch;
        var chats = DouyuProtocol.ParseChatMessages(
            "type@=chatmsg/rid@=1/uid@=u1/nn@=\u4F60\u597D/txt@=hello@sworld@A/level@=12/bnn@=fan/bl@=3/\0" +
            "type@=chatmsg/rid@=1/uid@=u2/txt@=literal@As/level@=invalid/\0type@=mrkl/",
            timestamp).ToList();

        Assert.HasCount(2, chats);
        Assert.AreEqual(1, chats[0].RoomId);
        Assert.AreEqual("u1", chats[0].UserId);
        Assert.AreEqual("\u4F60\u597D", chats[0].UserName);
        Assert.AreEqual("hello/world@", chats[0].Content);
        Assert.AreEqual(12, chats[0].UserLevel);
        Assert.AreEqual("fan", chats[0].FanMedalName);
        Assert.AreEqual(3, chats[0].FanMedalLevel);
        Assert.AreEqual(timestamp, chats[0].CreatedAt);
        Assert.AreEqual("u2", chats[1].UserId);
        Assert.AreEqual("literal@s", chats[1].Content);
        Assert.IsNull(chats[1].UserLevel);
    }

    // 5 references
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
}
