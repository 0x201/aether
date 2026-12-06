import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState, useCallback, useMemo } from "react"

import { useRoomOptions } from "@/hooks/useResourceOptions"
import type {
  CreateRoomRequest,
  Room,
  RoomSearchParams,
  UpdateRoomRequest,
} from "@/interface/room/type"
import { notify, type Notifier } from "@/lib/notify"
import { queryKeys, resetFailedQuery } from "@/lib/query-client"
import { createRoomService } from "@/services/roomService"

interface UseRoomMgtProps {
  messageApi?: Notifier
}

export const useRoomMgt = ({ messageApi = notify }: UseRoomMgtProps) => {
  const [editingRoom, setEditingRoom] = useState<Room | null>(null)
  const [isModalVisible, setIsModalVisible] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [sorter, setSorter] = useState<string | null>(null)
  const queryClient = useQueryClient()

  const [searchParams, setSearchParams] = useState<RoomSearchParams>({
    page: 1,
    pageSize: 20,
    roomName: "",
    roomId: "",
  })

  const service = useMemo(() => createRoomService(), [])

  const { fetchOptions: fetchRoomOptions } = useRoomOptions(messageApi)

  const requestParams = useMemo(
    () => ({
      ...searchParams,
      page: currentPage,
      pageSize,
      ...(sorter ? { sorter } : {}),
    }),
    [searchParams, currentPage, pageSize, sorter],
  )

  const listQuery = useQuery({
    queryKey: [...queryKeys.rooms, requestParams],
    queryFn: ({ signal }) => service.fetchRoomList(requestParams, { signal }),
    placeholderData: keepPreviousData,
    meta: {
      notifier: messageApi,
      errorMessage: "获取房间列表失败，请检查后端服务是否正常",
    },
  })
  const { refetch } = listQuery
  const loadRoomList = useCallback(async () => {
    await refetch()
  }, [refetch])
  const invalidateRooms = useCallback(
    async (success: boolean) => {
      if (success) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: queryKeys.rooms }),
          queryClient.invalidateQueries({ queryKey: queryKeys.danmakus }),
          queryClient.invalidateQueries({ queryKey: queryKeys.captureJobs }),
          queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
        ])
      }
    },
    [queryClient],
  )

  const deleteMutation = useMutation({
    mutationFn: service.deleteRoom,
    onSuccess: invalidateRooms,
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateRoomRequest }) =>
      service.updateRoom(id, data),
    onSuccess: invalidateRooms,
  })
  const createMutation = useMutation({
    mutationFn: service.createRoom,
    onSuccess: invalidateRooms,
  })

  const handlePageChange = useCallback(
    (page: number, limit?: number) => {
      setCurrentPage(page)
      if (limit && limit !== pageSize) {
        setPageSize(limit)
      }
    },
    [pageSize],
  )

  const handleSearch = useCallback(
    (newSearchParams: RoomSearchParams) => {
      resetFailedQuery(queryClient, [
        ...queryKeys.rooms,
        {
          ...newSearchParams,
          page: 1,
          pageSize,
          ...(sorter ? { sorter } : {}),
        },
      ])
      setSearchParams(newSearchParams)
      setCurrentPage(1)
    },
    [queryClient, pageSize, sorter],
  )

  const handleResetSearch = useCallback(() => {
    setSearchParams({
      page: 1,
      pageSize: 20,
      roomName: undefined,
      roomId: undefined,
    })
    setCurrentPage(1)
  }, [setSearchParams])

  const handleDelete = useCallback(
    async (id: number) => {
      return deleteMutation.mutateAsync(id)
    },
    [deleteMutation.mutateAsync],
  )

  const handleUpdate = useCallback(
    async (id: number, data: UpdateRoomRequest) => {
      return updateMutation.mutateAsync({ id, data })
    },
    [updateMutation.mutateAsync],
  )

  const handleCreate = useCallback(
    async (data: CreateRoomRequest) => {
      return createMutation.mutateAsync(data)
    },
    [createMutation.mutateAsync],
  )

  return {
    state: {
      roomList: listQuery.data?.data ?? [],
      loading: listQuery.isFetching,
      editingRoom,
      isModalVisible,
      total: listQuery.data?.total ?? 0,
      currentPage,
      pageSize,
      sorter,
      searchParams,
      error: listQuery.error,
    },
    actions: {
      loadRoomList,
      handlePageChange,
      handleSearch,
      handleResetSearch,
      handleDelete,
      handleUpdate,
      handleCreate,
      setEditingRoom,
      setIsModalVisible,
      setSorter,
      fetchRoomOptions,
    },
  }
}
