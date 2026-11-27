import { useQuery } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { QueryProvider } from "./query-provider"

function Probe({ queryFn }: { queryFn: () => Promise<string> }) {
  const query = useQuery({ queryKey: ["probe"], queryFn })

  return <span>{query.data ?? "loading"}</span>
}

describe("QueryProvider", () => {
  it("deduplicates components requesting the same query", async () => {
    const queryFn = vi.fn().mockResolvedValue("ready")

    render(
      <QueryProvider>
        <Probe queryFn={queryFn} />
        <Probe queryFn={queryFn} />
      </QueryProvider>,
    )

    await waitFor(() => expect(screen.getAllByText("ready")).toHaveLength(2))
    expect(queryFn).toHaveBeenCalledTimes(1)
  })
})
