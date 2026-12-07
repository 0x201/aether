using System.Buffers.Binary;

namespace Aether.Pulse.API.Application.Services;

internal static class DouyuProtocol
{
    private const int HeaderLength = 12;
    internal const int MaximumPacketLength = 1024 * 1024;

    internal static bool TryReadFrame(ReadOnlySpan<byte> data, out ReadOnlySpan<byte> payload, out int consumed)
    {
        payload = default;
        consumed = 0;
        if (data.Length < sizeof(uint))
        {
            return false;
        }

        var length = BinaryPrimitives.ReadUInt32LittleEndian(data);
        if (length < HeaderLength - sizeof(uint) + 1 || length > MaximumPacketLength - sizeof(uint))
        {
            throw new InvalidDataException($"Invalid Douyu packet length: {length}.");
        }
        if (data.Length < 2 * sizeof(uint))
        {
            return false;
        }
        if (BinaryPrimitives.ReadUInt32LittleEndian(data[4..]) != length)
        {
            throw new InvalidDataException("Douyu packet length fields do not match.");
        }

        var packetLength = checked((int)length + sizeof(uint));
        if (data.Length < packetLength)
        {
            return false;
        }
        if (data[packetLength - 1] != 0)
        {
            throw new InvalidDataException("Douyu packet is missing its null terminator.");
        }

        payload = data[HeaderLength..(packetLength - 1)];
        consumed = packetLength;
        return true;
    }

    internal static byte[] Encode(string message)
    {
        var terminated = message + '\0';
        var payloadLength = Encoding.UTF8.GetByteCount(terminated);
        var length = checked(payloadLength + HeaderLength);
        if (length > MaximumPacketLength)
        {
            throw new InvalidDataException("Douyu packet exceeds the maximum supported length.");
        }

        var packet = new byte[length];
        BinaryPrimitives.WriteUInt32LittleEndian(packet, (uint)(length - sizeof(uint)));
        BinaryPrimitives.WriteUInt32LittleEndian(packet.AsSpan(4), (uint)(length - sizeof(uint)));
        BinaryPrimitives.WriteUInt16LittleEndian(packet.AsSpan(8), 689);
        Encoding.UTF8.GetBytes(terminated.AsSpan(), packet.AsSpan(HeaderLength));
        return packet;
    }

    internal static IEnumerable<Danmaku> ParseChatMessages(string payload, DateTimeOffset receivedAt)
    {
        foreach (var message in payload.Split('\0', StringSplitOptions.RemoveEmptyEntries))
        {
            var fields = ParseFields(message);
            if (!fields.TryGetValue("type", out var type) || type != "chatmsg")
            {
                continue;
            }

            fields.TryGetValue("rid", out var rid);
            fields.TryGetValue("uid", out var uid);
            fields.TryGetValue("nn", out var name);
            fields.TryGetValue("txt", out var text);
            fields.TryGetValue("level", out var level);
            string? fanMedalName = null;
            int? fanMedalLevel = null;
            if (fields.TryGetValue("bnn", out var medal) && !string.IsNullOrEmpty(medal) &&
                fields.TryGetValue("bl", out var medalLevel) && !string.IsNullOrEmpty(medalLevel))
            {
                fanMedalName = medal;
                fanMedalLevel = int.TryParse(medalLevel, out var parsed) ? parsed : null;
            }

            yield return new Danmaku
            {
                RoomId = int.TryParse(rid, out var roomId) ? roomId : null,
                UserId = uid ?? string.Empty,
                UserName = name ?? string.Empty,
                Content = text ?? string.Empty,
                UserLevel = int.TryParse(level, out var userLevel) ? userLevel : null,
                FanMedalName = fanMedalName,
                FanMedalLevel = fanMedalLevel,
                CreatedAt = receivedAt
            };
        }
    }

    private static Dictionary<string, string> ParseFields(string message)
    {
        var fields = new Dictionary<string, string>();
        var span = message.AsSpan();
        foreach (var range in span.Split('/'))
        {
            var field = span[range];
            var separator = field.IndexOf("@=", StringComparison.Ordinal);
            if (separator <= 0)
            {
                continue;
            }
            fields[Unescape(field[..separator])] = Unescape(field[(separator + 2)..]);
        }
        return fields;
    }

    private static string Unescape(ReadOnlySpan<char> value)
    {
        return value.ToString().Replace("@s", "/").Replace("@A", "@");
    }
}