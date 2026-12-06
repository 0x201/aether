import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useCallback, useMemo, useReducer } from "react"

import { useRoomOptions } from "@/hooks/useResourceOptions"
import type { Danmaku } from "@/interface/danmaku/type"
import type { DanmakuSearchParams } from "@/interface/management/type"
import type { Notifier } from "@/lib/notify"
import { queryKeys, resetFailedQuery } from "@/lib/query-client"
import { createDanmakuService } from "@/services/danmakuService"

interface DanmakuState {
  editingDanmaku: Danmaku | null
  isModalVisible: boolean
  currentPage: number
  pageSize: number
  sorter: string | null
  searchParams: DanmakuSearchParams
}

type DanmakuAction =
  | { type: "SET_PAGE"; payload: { page: number; pageSize?: number } }
  | { type: "SET_SEARCH"; payload: DanmakuSearchParams }
  | { type: "RESET_SEARCH" }
  | { type: "SET_SORTER"; payload: string | null }
  | { type: "SET_EDITING_DANMAKU"; payload: Danmaku | null }
  | { type: "SET_MODAL_VISIBLE"; payload: boolean }

const initialState: DanmakuState = {
  editingDanmaku: null,
  isModalVisible: false,
  currentPage: 1,
  pageSize: 20,
  sorter: null,
  searchParams: {
    page: 1,
    pageSize: 20,
    userName: "",
    content: "",
    roomId: "",
  },
}

function danmakuReducer(state: DanmakuState, action: DanmakuAction): DanmakuState {
  switch (action.type) {
    case "SET_PAGE":
      return {
        ...state,
        currentPage: action.payload.page,
        pageSize: action.payload.pageSize ?? state.pageSize,
      }
    case "SET_SEARCH":
      return {
        ...state,
        searchParams: action.payload,
        currentPage: 1,
      }
    case "RESET_SEARCH":
      return {
        ...state,
        searchParams: {
          page: 1,
          pageSize: 20,
          userName: undefined,
          content: undefined,
          roomId: undefined,
          startTime: undefined,
          endTime: undefined,
        },
        currentPage: 1,
      }
    case "SET_SORTER":
      return { ...state, sorter: action.payload }
    case "SET_EDITING_DANMAKU":
      return { ...state, editingDanmaku: action.payload }
    case "SET_MODAL_VISIBLE":
      return { ...state, isModalVisible: action.payload }
    default:
      return state
  }
}

interface UseDanmakuMgtProps {
  messageApi: Notifier
}

export const useDanmakuMgt = ({ messageApi }: UseDanmakuMgtProps) => {
  const [state, dispatch] = useReducer(danmakuReducer, initialState)
  const queryClient = useQueryClient()

  const service = useMemo(() => createDanmakuService(), [])
  const { fetchOptions: fetchRoomOptions, resetError: resetRoomError } = useRoomOptions(messageApi)

  const medalLevelColors = useMemo(
    () => ({
      0: "var(--fan-medal-0-level)",
      1: "var(--fan-medal-1-level)",
      2: "var(--fan-medal-2-level)",
      3: "var(--fan-medal-3-level)",
      4: "var(--fan-medal-4-level)",
      5: "var(--fan-medal-5-level)",
    }),
    [],
  )

  const userLevelColors = useMemo(
    () => ({
      0: "var(--user-level-0)",
      1: "var(--user-level-1)",
      2: "var(--user-level-2)",
      3: "var(--user-level-3)",
      4: "var(--user-level-4)",
      5: "var(--user-level-5)",
      6: "var(--user-level-6)",
      7: "var(--user-level-7)",
      8: "var(--user-level-8)",
    }),
    [],
  )

  const requestParams = useMemo(
    () => ({
      ...state.searchParams,
      page: state.currentPage,
      pageSize: state.pageSize,
      ...(state.sorter ? { sorter: state.sorter } : {}),
    }),
    [state.searchParams, state.currentPage, state.pageSize, state.sorter],
  )

  const listQuery = useQuery({
    queryKey: [...queryKeys.danmakus, requestParams],
    queryFn: ({ signal }) => service.fetchDanmakus(requestParams, { signal }),
    placeholderData: keepPreviousData,
    meta: {
      notifier: messageApi,
      errorMessage: "获取弹幕列表失败，请检查后端服务是否正常",
    },
  })
  const { refetch } = listQuery
  const fetchDanmakus = useCallback(async () => {
    await refetch()
  }, [refetch])
  const invalidateDanmakus = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.danmakus }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
    ])
  }, [queryClient])
  const deleteMutation = useMutation({
    mutationFn: service.deleteDanmaku,
    onSuccess: invalidateDanmakus,
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Danmaku> }) =>
      service.updateDanmaku(id, data),
    onSuccess: invalidateDanmakus,
  })

  const handlePageChange = useCallback(
    (page: number, limit?: number) => {
      resetRoomError()
      dispatch({ type: "SET_PAGE", payload: { page, pageSize: limit } })
    },
    [resetRoomError],
  )

  const handleSearch = useCallback(
    (newSearchParams: DanmakuSearchParams) => {
      resetFailedQuery(queryClient, [
        ...queryKeys.danmakus,
        {
          ...newSearchParams,
          page: 1,
          pageSize: state.pageSize,
          ...(state.sorter ? { sorter: state.sorter } : {}),
        },
      ])
      resetRoomError()
      dispatch({ type: "SET_SEARCH", payload: newSearchParams })
    },
    [queryKeys, state.pageSize, state.sorter, resetRoomError],
  )

  const handleResetSearch = useCallback(() => {
    resetRoomError()
    dispatch({ type: "RESET_SEARCH" })
  }, [resetRoomError])

  const setSorter = useCallback((sorter: string | null) => {
    dispatch({ type: "SET_SORTER", payload: sorter })
  }, [])

  const setEditingDanmaku = useCallback((danmaku: Danmaku | null) => {
    dispatch({ type: "SET_EDITING_DANMAKU", payload: danmaku })
  }, [])

  const setIsModalVisible = useCallback((visible: boolean) => {
    dispatch({ type: "SET_MODAL_VISIBLE", payload: visible })
  }, [])

  const clearError = useCallback(() => {
    void queryClient.resetQueries({
      queryKey: [...queryKeys.danmakus, requestParams],
      exact: true,
    })
  }, [queryClient, requestParams])

  const handleDelete = useCallback(
    async (id: number) => {
      try {
        await deleteMutation.mutateAsync(id)
        messageApi.success("删除成功")
        return true
      } catch (error) {
        console.error("Failed to delete danmaku: ", error)
        messageApi.error("删除失败")
        return false
      }
    },
    [deleteMutation.mutateAsync, messageApi],
  )

  const handleUpdate = useCallback(
    async (id: number, data: Partial<Danmaku>) => {
      try {
        await updateMutation.mutateAsync({ id, data })
        messageApi.success("更新成功")
        return true
      } catch (error) {
        console.error("Failed to update danmaku: ", error)
        messageApi.error("更新失败")
        return false
      }
    },
    [updateMutation.mutateAsync, messageApi],
  )

  return {
    state: {
      danmakuList: listQuery.data?.data ?? [],
      loading: listQuery.isFetching,
      editingDanmaku: state.editingDanmaku,
      isModalVisible: state.isModalVisible,
      total: listQuery.data?.total,
      currentPage: state.currentPage,
      pageSize: state.pageSize,
      sorter: state.sorter,
      searchParams: state.searchParams,
      error: listQuery.error,
      medalLevelColors,
      userLevelColors,
    },
    actions: {
      fetchDanmakus,
      handlePageChange,
      handleSearch,
      handleResetSearch,
      handleDelete,
      handleUpdate,
      setEditingDanmaku,
      setIsModalVisible,
      setSorter,
      clearError,
      fetchRoomOptions,
      resetRoomError,
    },
  }
}
