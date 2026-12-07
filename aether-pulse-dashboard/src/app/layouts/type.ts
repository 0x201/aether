import type { ReactNode } from "react"

export type LayoutType = "default" | "app"

export interface LayoutProps {
  children: ReactNode
  actions: ReactNode
}

export interface AppNavigationProps {
  mode?: "horizontal" | "inline"
  theme?: "light" | "dark"
  currentMainMenu?: string
  onMenuClick?: (key: string) => void
}
