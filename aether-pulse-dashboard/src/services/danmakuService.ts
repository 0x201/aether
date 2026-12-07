import config from "@/config"
import { request, requestVoid, toSearchParams } from "@/lib/api"
import type { PaginationResponse } from "@/types/api"
import type { Danmaku, DanmakuSearchParams } from "@/types/danmaku"

const baseUrl = `/api/${config.apiVersion}/danmakus`

export interface DanmakuService {
  fetchDanmakus: (
    searchParams: DanmakuSearchParams | null,
    options?: { signal?: AbortSignal },
  ) => Promise<PaginationResponse<Danmaku>>
  deleteDanmaku: (id: number) => Promise<boolean>
  updateDanmaku: (id: number, data: Partial<Danmaku>) => Promise<boolean>
}

export const createDanmakuService = (): DanmakuService => {
  return {
    fetchDanmakus: (searchParams: DanmakuSearchParams | null, options?: { signal?: AbortSignal }) =>
      request(`${baseUrl}?${toSearchParams(searchParams)}`, options),
    deleteDanmaku: async (id: number) => {
      await requestVoid(`${baseUrl}/${id}`, {
        method: "DELETE",
      })
      return true
    },
    updateDanmaku: async (id: number, data: Partial<Danmaku>) => {
      await requestVoid(`${baseUrl}/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      })
      return true
    },
  }
}
