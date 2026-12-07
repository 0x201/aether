import config from "@/config"
import type {
  CaptureJob,
  CaptureSearchParams,
  StartCaptureRequest,
  StartCaptureResponse,
  StopCaptureRequest,
} from "@/features/capture/types"
import { request, requestVoid, toSearchParams } from "@/lib/api"
import type { PaginationResponse } from "@/types/api"

const baseUrl = `/api/${config.apiVersion}/danmakus`

export interface CaptureService {
  fetchJobs: (
    searchParams: CaptureSearchParams | null,
    options?: { signal?: AbortSignal },
  ) => Promise<PaginationResponse<CaptureJob>>
  startCapture: (request: StartCaptureRequest) => Promise<StartCaptureResponse>
  stopCapture: (request: StopCaptureRequest) => Promise<void>
}

export const createCaptureService = (): CaptureService => {
  return {
    fetchJobs: async (
      searchParams: CaptureSearchParams | null,
      options?: { signal?: AbortSignal },
    ) => request(`${baseUrl}/capture/jobs?${toSearchParams(searchParams)}`, options),
    startCapture: (payload) =>
      request(`${baseUrl}/capture/start`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    stopCapture: (payload) =>
      requestVoid(`${baseUrl}/capture/stop`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  }
}
