import { ChevronDown } from "lucide-react"
import type { ReactNode } from "react"

import { Button } from "./ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "./ui/collapsible"

export function FilterPanel({ children }: { children: ReactNode }) {
  return (
    <Collapsible className="min-w-0 rounded-xl border bg-card">
      <CollapsibleTrigger
        render={<Button variant="ghost" className="w-full justify-between rounded-xl p-4" />}
      >
        搜索和筛选
        <ChevronDown />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="border-t p-4">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  )
}
