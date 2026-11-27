import { Suspense } from "react";
import { useLocation } from "react-router-dom";

import { LocaleSwitcher } from "@/components/locale-switcher";
import { ModeToggle } from "@/components/mode-toggle";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";

import { AppRoutes } from "../routes/app-routes";
import { ErrorBoundary } from "./ErrorBoundary";
import { SidebarNavigation } from "./SidebarNavigation";

export function AppLayout() {
  const { pathname } = useLocation();

  return (
    <SidebarProvider className="h-svh overflow-hidden">
      <SidebarNavigation />

      <SidebarInset className="min-h-0 overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b bg-background px-3">
          <SidebarTrigger />
          <div className="flex items-center gap-2">
            <ModeToggle />
            <LocaleSwitcher />
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <ErrorBoundary resetKey={pathname}>
            <Suspense fallback={<div className="p-4">Loading...</div>}>
              <AppRoutes />
            </Suspense>
          </ErrorBoundary>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
