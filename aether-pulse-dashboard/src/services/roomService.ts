import config from "@/config"
import { request, requestVoid, toSearchParams } from "@/lib/api"
import type { PaginationResponse } from "@/types/api"
import type { CreateRoomRequest, Room, RoomSearchParams, UpdateRoomRequest } from "@/types/room"

const baseUrl = `/api/${config.apiVersion}/danmakus/rooms`

export interface RoomService {
  fetchRoomList: (
    searchParams: RoomSearchParams | null,
    options?: { signal?: AbortSignal },
  ) => Promise<PaginationResponse<Room>>
  getRoomById: (id: number) => Promise<Room | null>
  createRoom: (request: CreateRoomRequest) => Promise<boolean>
  updateRoom: (id: number, request: UpdateRoomRequest) => Promise<boolean>
  deleteRoom: (id: number) => Promise<boolean>
}

export const createRoomService = (): RoomService => {
  return {
    fetchRoomList: (searchParams, options) =>
      request(`${baseUrl}?${toSearchParams(searchParams)}`, options),
    getRoomById: (id) => request(`${baseUrl}/${id}`),
    createRoom: async (payload) => {
      await requestVoid(baseUrl, {
        method: "POST",
        body: JSON.stringify(payload),
      })
      return true
    },
    updateRoom: async (id, payload) => {
      await requestVoid(`${baseUrl}/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      })
      return true
    },
    deleteRoom: async (id) => {
      await requestVoid(`${baseUrl}/${id}`, { method: "DELETE" })
      return true
    },
  }
}
