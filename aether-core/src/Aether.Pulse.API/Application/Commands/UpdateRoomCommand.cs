namespace Aether.Pulse.API.Application.Commands;

public sealed record UpdateRoomCommand(int Id, int RoomId, string RoomName);