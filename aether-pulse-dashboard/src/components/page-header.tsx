import type { ReactNode } from "react"

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
}: {
  title: string
  description: string
  eyebrow: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="flex flex-wrap items-center gap-3 border-b pb-3">
      <div className="min-w-0 flex-[1_1_24rem] space-y-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-xl leading-7 font-semibold tracking-tight md:text-2xl md:leading-8">
            {title}
          </h1>
          <p className="flex items-center gap-2 font-mono text-[0.625rem] leading-4 font-medium tracking-[0.16em] text-muted-foreground">
            {eyebrow}
          </p>
        </div>
        <p className="text-xs leading-5 text-muted-foreground">{description}</p>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}
