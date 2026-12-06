import { House, RefreshCw, ServerCrash } from "lucide-react"
import { Link } from "react-router-dom"

import { Button } from "@/components/ui/button"

interface ServerErrorPageProps {
  /** Error surfaced by the nearest error boundary, when available. */
  error?: Error | null
  /** Custom recovery action; defaults to a full page reload. */
  onRetry?: () => void
}

export default function ServerErrorPage({ error, onRetry }: ServerErrorPageProps) {
  const handleRetry = onRetry ?? (() => window.location.reload())

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col items-center justify-center gap-4 p-6 text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <ServerCrash className="size-6" />
        </span>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-widest text-destructive">500</p>
          <h1 className="text-xl font-semibold">Something went wrong</h1>
          <p className="text-sm text-muted-foreground">
            This screen failed to render. The error was logged to the browser console — retrying or
            switching to another workspace usually helps.
          </p>
        </div>

        {error?.message && (
          <pre className="max-w-full overflow-x-auto rounded-lg border bg-muted/50 px-3 py-2 text-left font-mono text-[11px] whitespace-pre-wrap text-muted-foreground">
            {error.message}
          </pre>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button onClick={handleRetry}>
            <RefreshCw className="size-4" />
            Try again
          </Button>
          <Button variant="outline" render={<Link to="/" />}>
            <House className="size-4" />
            Back to home
          </Button>
        </div>
      </div>
    </div>
  )
}
