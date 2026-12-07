import { LocaleSwitcher } from "@/components/locale-switcher"
// import { ModeToggle } from "@/components/mode-toggle"
import { ThemeSwitch } from "@/components/ThemeToggle"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"

import type { LayoutProps } from "../layouts/type"
import { SidebarNavigation } from "./SidebarNavigation"

export function AppLayout({ children, actions }: LayoutProps) {
  return (
    <SidebarProvider className="h-svh overflow-hidden">
      <SidebarNavigation />

      <SidebarInset className="min-w-0 min-h-0 overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b bg-background px-3">
          <SidebarTrigger />
          <div className="flex items-center gap-2">
            {actions}
            <ThemeSwitch />
            {/* <ModeToggle /> */}
            <LocaleSwitcher />
          </div>
        </header>

        <main
          data-slot="workspace-content"
          className="min-h-0 min-w-0 flex-1 overflow-auto bg-muted/20"
        >
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
