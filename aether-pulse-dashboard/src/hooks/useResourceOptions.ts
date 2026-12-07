import { useCallback, useMemo, useRef } from "react"

import type { Notifier } from "@/lib/notify"
import { createRoomService } from "@/services/roomService"
import type { Room, RoomOption, RoomSearchParams } from "@/types/room"

export interface ResourceOption {
  label: string
  value: string
}

export interface UseResourceOptionsProps<T extends ResourceOption, R> {
  messageApi: Notifier
  fetchFunction: (
    page: number,
    pageSize: number,
    search?: string,
    signal?: AbortSignal,
  ) => Promise<{ data: R[]; total: number }>
  mapToOption: (item: R) => T
}

export function useResourceOptions<T extends ResourceOption, R>({
  messageApi,
  fetchFunction,
  mapToOption,
}: UseResourceOptionsProps<T, R>) {
  const errorRef = useRef(false)

  const fetchOptions = useCallback(
    async (page: number = 1, pageSize: number = 20, search?: string, signal?: AbortSignal) => {
      try {
        const response = await fetchFunction(page, pageSize, search)
        errorRef.current = false
        return {
          data: response.data.map(mapToOption),
          total: response.total,
        }
      } catch (error) {
        if (signal?.aborted || (error instanceof Error && error.name === "AbortError")) throw error
        console.error("Failed to fetch options:", error)
        if (!errorRef.current) {
          messageApi.error("获取选项失败，请检查后端服务是否正常")
        }
        errorRef.current = true
        throw error
      }
    },
    [fetchFunction, mapToOption, messageApi],
  )

  const resetError = useCallback(() => {
    errorRef.current = false
  }, [])

  return {
    fetchOptions,
    resetError,
  }
}

export const useRoomOptions = (messageApi: Notifier) => {
  const roomService = useMemo(() => createRoomService(), [])
  const fetchFunction = useCallback(
    async (page: number, pageSize: number, search?: string, signal?: AbortSignal) => {
      const searchParams: RoomSearchParams = {
        page,
        pageSize,
        roomName: search || undefined,
      }
      return roomService.fetchRoomList(searchParams, { signal })
    },
    [roomService],
  )
  const mapToOption = useCallback(
    (room: Room): RoomOption => ({
      label: `${room.roomName} (房间ID: ${room.roomId})`,
      value: room.roomId.toString(),
    }),
    [],
  )
  return useResourceOptions({
    messageApi,
    fetchFunction,
    mapToOption,
  })
}
