import { Activity } from "lucide-react"

interface AppLogoProps {
  compact?: boolean
}
export function AppLogo({ compact = false }: AppLogoProps) {
  return (
    <>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Activity className="size-5" aria-hidden="true" />
      </span>
      <span className={compact ? "sr-only" : "truncate"}>Social Dashboard</span>
    </>
  )
}
