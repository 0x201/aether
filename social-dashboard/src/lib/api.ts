import axios from "axios";

const DEFAULT_BASE = "";

let _baseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? DEFAULT_BASE;

export interface ErrorResponse {
  detail: string;
}

const client = axios.create({
  baseURL: _baseUrl,
  headers: { "Content-Type": "application/json" },
});

function parseBody(body: BodyInit | null | undefined): unknown {
  if (typeof body !== "string") return body;
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

export function setBaseUrl(url: string) {
  _baseUrl = url;
  client.defaults.baseURL = url;
}

export function getBaseUrl() {
  return _baseUrl;
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    const response = await client.request<T>({
      url: path,
      method: init?.method ?? "GET",
      data: parseBody(init?.body),
      headers: init?.headers as Record<string, string> | undefined,
    });
    return response.data;
  } catch (error) {
    if (axios.isAxiosError<ErrorResponse>(error)) {
      const detail = error.response?.data?.detail;
      throw new Error(detail ?? error.message ?? `HTTP ${error.response?.status ?? 500}`, {
        cause: error,
      });
    }
    throw error;
  }
}
