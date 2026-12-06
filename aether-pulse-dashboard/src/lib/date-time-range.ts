export interface DateTimeRange {
  start: string
  end: string
}

export const emptyDateTimeRange: DateTimeRange = { start: "", end: "" }

export function parseDateTimeRange(range: DateTimeRange): {
  params: { startTime?: string; endTime?: string }
  error?: string
} {
  if (!range.start && !range.end) return { params: {} }
  if (!range.start || !range.end) return { params: {}, error: "请选择完整的开始和结束时间" }
  const start = new Date(range.start)
  const end = new Date(range.end)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()))
    return { params: {}, error: "时间格式无效" }
  if (start > end) return { params: {}, error: "结束时间不能早于开始时间" }
  return { params: { startTime: start.toISOString(), endTime: end.toISOString() } }
}
