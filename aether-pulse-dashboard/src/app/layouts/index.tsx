import { Suspense, useState } from "react"
import { Outlet, useLocation } from "react-router-dom"

import { notify } from "@/lib/notify"

import { AppLayout } from "../components/AppLayout"
import DefaultLayout from "../components/DefaultLayout"
import { ErrorBoundary } from "../components/ErrorBoundary"
import { LayoutSwitcher } from "../components/LayoutSwitcher"
import type { LayoutType } from "./type"

const LAYOUT_STORAGE_KEY = "social-dashboard-layout"

function getStoredLayout(): LayoutType {
  try {
    const stored = localStorage.getItem(LAYOUT_STORAGE_KEY)
    if (stored === "default" || stored === "app") return stored
    if (stored !== null) console.warn("Invalid stored layout preference:", stored)
  } catch (error) {
    console.warn("Unable to read layout preference:", error)
  }
  return "default"
}

export default function Layout() {
  const [layout, setLayout] = useState<LayoutType>(getStoredLayout)
  const { pathname } = useLocation()
  const SelectedLayout = layout === "default" ? DefaultLayout : AppLayout

  const changeLayout = (nextLayout: LayoutType) => {
    setLayout(nextLayout)
    try {
      localStorage.setItem(LAYOUT_STORAGE_KEY, nextLayout)
    } catch (error) {
      console.warn("Unable to persist layout preference:", error)
      notify.warning("布局已切换，但无法保存设置。")
    }
  }

  return (
    <SelectedLayout actions={<LayoutSwitcher value={layout} onChange={changeLayout} />}>
      <ErrorBoundary resetKey={pathname}>
        <Suspense
          fallback={
            <div role="status" className="p-4">
              Loading...
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </ErrorBoundary>
    </SelectedLayout>
  )
}
