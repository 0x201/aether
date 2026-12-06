import type { PaginationRequest, SortedRequest, TimeRangeRequest } from "./api"

export interface Danmaku {
  id: number
  userId: string
  userName: string
  content: string
  fanMedalName?: string
  fanMedalLevel?: number
  userLevel?: number
  roomId?: number
  roomName?: string
  createdAt: string
}

export interface DanmakuSearchParams extends PaginationRequest, SortedRequest, TimeRangeRequest {
  userName?: string
  content?: string
  roomId?: string
}
