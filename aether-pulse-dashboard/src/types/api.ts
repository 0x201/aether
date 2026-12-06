import type { components } from "@/contracts/dydanmaku"

export interface PaginationRequest {
  page: number
  pageSize: number
}

export interface SortedRequest {
  sorter?: string
}

export interface TimeRangeRequest {
  startTime?: string
  endTime?: string
}

export type Response = components["schemas"]["Result"]

export interface DataResponse<T> extends Response {
  data: T
}

export interface PaginationResponse<T> extends Response {
  data: T[]
  total: number
}
