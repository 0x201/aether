import { QueryCache, QueryClient, type QueryKey } from "@tanstack/react-query"

import type { Notifier } from "./notify"

interface QueryMeta extends Record<string, unknown> {
  errorMessage?: string
  notifier?: Notifier
}

declare module "@tanstack/react-query" {
  interface Register {
    queryMeta: QueryMeta
  }
}

export const queryKeys = {
  rooms: ["rooms"],
  danmakus: ["danmakus"],
  captureJobs: ["capture-jobs"],
  dashboard: ["dashboard"],
} as const

export function resetFailedQuery(client: QueryClient, queryKey: QueryKey) {
  if (client.getQueryState(queryKey)?.status === "error") {
    void client.resetQueries({ queryKey, exact: true })
  }
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      if (query.meta?.errorMessage) {
        console.error(query.meta.errorMessage, error)
        query.meta.notifier?.error(query.meta.errorMessage)
      }
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: false,
      refetchOnWindowFocus: false,
    },
    mutations: { retry: false },
  },
})
