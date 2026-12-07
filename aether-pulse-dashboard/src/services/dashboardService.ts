import config from "@/config"
import type { DanmakuStatsResponse, WordFreqResponse } from "@/features/dashboard/type"
import { request } from "@/lib/api"

const baseUrl = `/api/${config.apiVersion}/danmakus`

export interface DashboardService {
  fetchStats: (
    params: Record<string, string>,
    signal?: AbortSignal,
  ) => Promise<DanmakuStatsResponse>
  fetchWordFreq: (params: Record<string, string>, signal?: AbortSignal) => Promise<WordFreqResponse>
}

export const createDashboardService = (): DashboardService => {
  return {
    fetchStats: (params, signal) =>
      request(`${baseUrl}/stats?${new URLSearchParams(params)}`, { signal }),

    fetchWordFreq: (params, signal) =>
      request(`${baseUrl}/analysis-data?${new URLSearchParams(params)}`, { signal }),
  }
}
