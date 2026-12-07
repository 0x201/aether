import { LayoutPanelTop, PanelLeft } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import type { LayoutType } from "../layouts/type"

interface LayoutSwitcherProps {
  value: LayoutType
  onChange: (value: LayoutType) => void
}

export function LayoutSwitcher({ value, onChange }: LayoutSwitcherProps) {
  const Icon = value === "default" ? LayoutPanelTop : PanelLeft

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="icon" aria-label="切换布局" title="切换布局">
            <Icon aria-hidden="true" />
          </Button>
        }
      ></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuRadioGroup value={value}>
          <DropdownMenuRadioItem value="default" onClick={() => onChange("default")}>
            <LayoutPanelTop />
            顶部布局
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="app" onClick={() => onChange("app")}>
            <PanelLeft />
            侧栏布局
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
