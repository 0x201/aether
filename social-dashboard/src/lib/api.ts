import ky, { HTTPError } from "ky"

import type { components } from "@/contracts/dydanmaku"

let baseUrl = import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_API_URL ?? ""

export type ErrorResponse = components["schemas"]["ProblemDetails"]

const client = ky.create({
  headers: { "Content-Type": "application/json" },
  retry: 0,
  timeout: false,
})

export function setBaseUrl(url: string) {
  baseUrl = url
}

export function getBaseUrl() {
  return baseUrl
}

export function toSearchParams(params: object | null) {
  return new URLSearchParams(
    Object.entries(params ?? {})
      .filter(([, value]) => value !== "" && value !== undefined && value !== null)
      .map(([key, value]): [string, string] => [key, String(value)]),
  )
}

function resolveUrl(path: string) {
  if (!baseUrl || /^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(path)) return path
  return `${baseUrl.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`
}

function errorMessage(data: unknown) {
  if (typeof data !== "object" || data === null) return undefined
  if ("detail" in data && typeof data.detail === "string" && data.detail) return data.detail
  if ("message" in data && typeof data.message === "string" && data.message) return data.message
  return undefined
}

async function sendRequest(path: string, init?: RequestInit) {
  try {
    return await client(resolveUrl(path), init)
  } catch (error) {
    if (error instanceof HTTPError) {
      throw new Error(errorMessage(error.data) ?? error.message, { cause: error })
    }
    throw error
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await sendRequest(path, init)
  return response.json<T>()
}

export async function resolveVoid(path: string, init?: RequestInit): Promise<void> {
  await sendRequest(path, init)
}
