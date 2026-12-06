import { useQueryClient } from "@tanstack/react-query"
import { useCallback, useMemo, useRef } from "react"

import type { Room, RoomOption, RoomSearchParams } from "@/interface/room/type"
import type { Notifier } from "@/lib/notify"
import { queryKeys } from "@/lib/query-client"
import { createRoomService } from "@/services/roomService"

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
    async (page: number = 1, pageSize: number = 20, search?: string) => {
      try {
        const response = await fetchFunction(page, pageSize, search)
        errorRef.current = false
        return {
          data: response.data.map(mapToOption),
          total: response.total,
        }
      } catch (error) {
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
  const queryClient = useQueryClient()
  const roomService = useMemo(() => createRoomService(), [])
  const fetchFunction = useCallback(
    async (page: number, pageSize: number, search?: string) => {
      const searchParams: RoomSearchParams = {
        page,
        pageSize,
        roomName: search || undefined,
      }
      return queryClient.fetchQuery({
        queryKey: [...queryKeys.rooms, "options", searchParams],
        queryFn: ({ signal }) => roomService.fetchRoomList(searchParams, { signal }),
      })
    },
    [roomService, queryClient],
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
