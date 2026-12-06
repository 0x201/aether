import { revalidateLogic, useForm, useSelector } from "@tanstack/react-form"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useCallback, useMemo, useReducer, useState } from "react"

import type { CaptureJob, CaptureSearchParams } from "@/features/capture/types"
import { useRoomOptions } from "@/hooks/useResourceOptions"
import type { RoomOption } from "@/interface/room/type"
import { emptyDateTimeRange, parseDateTimeRange } from "@/lib/date-time-range"
import { focusFirstInvalidField } from "@/lib/form-focus"
import type { Notifier } from "@/lib/notify"
import { queryKeys, resetFailedQuery } from "@/lib/query-client"
import { createCaptureService } from "@/services/captureService"

interface CaptureState {
  currentPage: number
  pageSize: number
  sorter: string | null
  searchParams: CaptureSearchParams
  captureStartRes: string
  isCaptureSuccess: boolean
}

type CaptureAction =
  | { type: "SET_PAGE"; payload: { page: number; pageSize?: number } }
  | { type: "SET_SORTER"; payload: string | null }
  | { type: "SET_SEARCH_PARAMS"; payload: CaptureSearchParams }
  | { type: "RESET_SEARCH" }
  | { type: "SET_CAPTURE_SUCCESS"; payload: string }
  | { type: "CLEAR_CAPTURE_SUCCESS" }

const initialState: CaptureState = {
  currentPage: 1,
  pageSize: 20,
  sorter: null,
  searchParams: { page: 1, pageSize: 20, status: "", roomId: "" },
  captureStartRes: "",
  isCaptureSuccess: false,
}

function captureReducer(state: CaptureState, action: CaptureAction): CaptureState {
  switch (action.type) {
    case "SET_PAGE":
      return {
        ...state,
        currentPage: action.payload.page,
        pageSize: action.payload.pageSize ?? state.pageSize,
      }
    case "SET_SORTER":
      return { ...state, sorter: action.payload }
    case "RESET_SEARCH":
      return { ...state, searchParams: initialState.searchParams, currentPage: 1 }
    case "SET_SEARCH_PARAMS":
      return { ...state, searchParams: action.payload, currentPage: 1 }
    case "SET_CAPTURE_SUCCESS":
      return { ...state, captureStartRes: action.payload, isCaptureSuccess: true }
    case "CLEAR_CAPTURE_SUCCESS":
      return { ...state, isCaptureSuccess: false, captureStartRes: "" }
    default:
      return state
  }
}

interface UseCaptureMgtProps {
  messageApi: Notifier
}
const durationPresets = Array.from({ length: 12 }, (_, index) => 3600 * (index + 1))

export const useCaptureMgt = ({ messageApi }: UseCaptureMgtProps) => {
  const [state, dispatch] = useReducer(captureReducer, initialState)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [selectedRoom, setSelectedRoom] = useState<RoomOption | null>(null)
  const [queryRoom, setQueryRoom] = useState<RoomOption | null>(null)
  const [filterStatus, setFilterStatus] = useState("")
  const [dateRange, setDateRange] = useState(emptyDateTimeRange)
  const [stoppingJobId, setStoppingJobId] = useState<number | null>(null)
  const queryClient = useQueryClient()
  const service = useMemo(() => createCaptureService(), [])
  const { fetchOptions: fetchRoomOptions, resetError: resetRoomError } = useRoomOptions(messageApi)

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
    queryKey: [...queryKeys.captureJobs, requestParams],
    queryFn: ({ signal }) => service.fetchJobs(requestParams, { signal }),
    placeholderData: keepPreviousData,
    meta: {
      notifier: messageApi,
      errorMessage: "获取任务列表失败，请检查后端服务是否正常",
    },
  })
  const { refetch } = listQuery
  const fetchJobs = useCallback(async () => {
    await refetch()
  }, [refetch])
  const startMutation = useMutation({ mutationFn: service.startCapture })
  const stopMutation = useMutation({ mutationFn: service.stopCapture })
  const invalidateCaptureData = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.captureJobs }),
      queryClient.invalidateQueries({ queryKey: queryKeys.danmakus }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
    ])
  }, [queryClient])

  const startCapture = useCallback(
    async (roomId: string, duration: number) => {
      if (!roomId) {
        messageApi.error("请输入房间ID")
        return false
      }

      try {
        const result = await startMutation.mutateAsync({
          roomId: Number(roomId),
          duration,
        })
        dispatch({
          type: "SET_CAPTURE_SUCCESS",
          payload: `开始捕获直播间 -> 主播: ${result.data.roomName}`,
        })
        resetRoomError()
        await invalidateCaptureData()
        return true
      } catch (error) {
        console.error("启动捕获任务失败:", error)
        messageApi.error("启动捕获任务失败")
        return false
      }
    },
    [startMutation.mutateAsync, messageApi, invalidateCaptureData, resetRoomError],
  )

  const stopCapture = useCallback(
    async (roomId: number) => {
      try {
        await stopMutation.mutateAsync({ roomId })
        resetRoomError()
        await invalidateCaptureData()
      } catch (error) {
        console.error("停止捕获任务失败:", error)
        messageApi.error("停止捕获任务失败")
      }
    },
    [stopMutation.mutateAsync, invalidateCaptureData, resetRoomError, messageApi],
  )

  const handlePageChange = useCallback((page: number, pageSize?: number) => {
    dispatch({ type: "SET_PAGE", payload: { page, pageSize } })
  }, [])

  const handleSearch = useCallback(
    (newSearchParams: CaptureSearchParams) => {
      resetFailedQuery(queryClient, [
        ...queryKeys.captureJobs,
        {
          ...newSearchParams,
          page: 1,
          pageSize: state.pageSize,
          ...(state.sorter ? { sorter: state.sorter } : {}),
        },
      ])
      dispatch({ type: "SET_SEARCH_PARAMS", payload: newSearchParams })
      resetRoomError()
    },
    [queryClient, state.pageSize, state.sorter, resetRoomError],
  )

  const handleResetSearch = useCallback(() => {
    resetRoomError()
    dispatch({
      type: "RESET_SEARCH",
    })
  }, [resetRoomError])

  const setSorter = useCallback((sorter: string | null) => {
    dispatch({ type: "SET_SORTER", payload: sorter })
  }, [])

  const clearCaptureSuccess = useCallback(() => {
    dispatch({ type: "CLEAR_CAPTURE_SUCCESS" })
  }, [])

  const form = useForm({
    defaultValues: { roomId: "", duration: 3600 },
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: ({ value }) => {
        const roomId = /^[1-9]\d*$/.test(value.roomId.trim()) ? undefined : "请输入有效的房间ID"
        let duration: string | undefined
        if (!Number.isFinite(value.duration)) duration = "请输入有效的时长"
        else if (!Number.isInteger(value.duration)) duration = "时长必须为整数"
        else if (value.duration <= 0) duration = "时长必须大于 0"
        return roomId || duration ? { fields: { roomId, duration } } : undefined
      },
    },
    onSubmitInvalid: ({ formApi }) => focusFirstInvalidField(formApi.getAllErrors().fields),
    onSubmit: async ({ value, formApi }) => {
      if (await startCapture(value.roomId.trim(), value.duration)) {
        messageApi.success("开始捕获屏幕")
        setIsDialogOpen(false)
        setSelectedRoom(null)
        formApi.reset({ roomId: "", duration: value.duration }, { keepDefaultValues: true })
      }
    },
  })
  const isSubmitting = useSelector(form.store, (formState) => formState.isSubmitting)
  const duration = useSelector(form.store, (formState) => formState.values.duration)

  const openDialog = useCallback(() => setIsDialogOpen(true), [])
  const closeDialog = useCallback(() => {
    if (form.state.isSubmitting) return
    setIsDialogOpen(false)
    setSelectedRoom(null)
    form.reset(
      { roomId: "", duration: form.getFieldValue("duration") },
      { keepDefaultValues: true },
    )
  }, [form])
  const handleDialogOpenChange = useCallback(
    (open: boolean) => {
      if (!open) closeDialog()
    },
    [closeDialog],
  )

  const selectRoom = useCallback(
    (room: RoomOption | null) => {
      setSelectedRoom(room)
      form.setFieldValue("roomId", room?.value ?? "")
    },
    [form],
  )

  const setManualRoomId = useCallback(
    (value: string) => {
      setSelectedRoom(null)
      form.setFieldValue("roomId", value)
    },
    [form],
  )
  const setDurationPreset = useCallback(
    (value: string) => {
      if (value) form.setFieldValue("duration", Number(value))
    },
    [form],
  )

  const setDurationSeconds = useCallback(
    (value: string) => {
      form.setFieldValue("duration", value === "" ? NaN : Number(value))
    },
    [form],
  )

  const submitSearch = useCallback(() => {
    const parsed = parseDateTimeRange(dateRange)
    if (parsed.error) {
      messageApi.warning(parsed.error)
      return
    }
    handleSearch({
      page: 1,
      pageSize: 10,
      status: filterStatus || undefined,
      roomId: queryRoom?.value,
      ...parsed.params,
    })
  }, [dateRange, filterStatus, queryRoom, messageApi, handleSearch])

  const resetSearch = useCallback(() => {
    setFilterStatus("")
    setQueryRoom(null)
    setDateRange(emptyDateTimeRange)
    handleResetSearch()
  }, [handleResetSearch])

  const canStopJob = useCallback(
    (job: CaptureJob) => job.status === "Running" && stoppingJobId === null,
    [stoppingJobId],
  )

  const stopJob = useCallback(
    async (job: CaptureJob) => {
      setStoppingJobId(job.id)
      try {
        await stopCapture(job.roomId)
      } finally {
        setStoppingJobId(null)
      }
    },
    [stopCapture],
  )

  return {
    form,
    state: {
      ...state,
      jobList: listQuery.data?.data ?? [],
      total: listQuery.data?.total ?? 0,
      loading: listQuery.isFetching,
      error: listQuery.error,
      hasError: listQuery.isError,
      isDialogOpen,
      selectedRoom,
      queryRoom,
      filterStatus,
      dateRange,
      stoppingJobId,
      isSubmitting,
      durationPresets,
      durationPreset: durationPresets.includes(duration) ? String(duration) : "",
      durationInputValue: Number.isNaN(duration) ? "" : duration,
    },
    actions: {
      fetchJobs,
      fetchRoomOptions,
      startCapture,
      stopCapture,
      handlePageChange,
      handleSearch,
      handleResetSearch,
      setSorter,
      clearCaptureSuccess,
      openDialog,
      closeDialog,
      handleDialogOpenChange,
      selectRoom,
      setManualRoomId,
      setDurationPreset,
      setDurationSeconds,
      setQueryRoom,
      setFilterStatus,
      setDateRange,
      submitSearch,
      resetSearch,
      submitCapture: form.handleSubmit,
      canStopJob,
      stopJob,
    },
  }
}
