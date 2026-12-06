import { ArrowLeft, FileQuestionMark, House } from "lucide-react"
import { Link, useLocation, useNavigate } from "react-router-dom"

import { Button } from "@/components/ui/button"

export default function NotFoundPage() {
  const location = useLocation()
  const navigate = useNavigate()

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col items-center justify-center gap-4 p-6 text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <FileQuestionMark className="size-6" />
        </span>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-widest text-muted-foreground">404</p>
          <h1 className="text-xl font-semibold">Page not found</h1>
          <p className="text-sm text-muted-foreground">
            Nothing is routed to{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs break-all">
              {location.pathname}
            </code>
            . It may have been moved, or the link is out of date.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button render={<Link to="/" />}>
            <House className="size-4" />
            Back to home
          </Button>
          <Button variant="outline" onClick={() => navigate(-1)}>
            <ArrowLeft className="size-4" />
            Go back
          </Button>
        </div>
      </div>
    </div>
  )
}
