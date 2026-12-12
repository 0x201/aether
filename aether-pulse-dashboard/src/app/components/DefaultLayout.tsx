import { cn } from "cn"
import { PanelLeftClose, PanelLeftOpen, X } from "lucide-react"
import { useEffect, useState } from "react"
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom"

import { AppLogo } from "@/app/components/AppLogo"
import { routes } from "@/app/routes/route-config"
import MessageBox from "@/components/message-box"
import { ThemeSwitch } from "@/components/ThemeToggle"
import { Button } from "@/components/ui/button"

import type { LayoutProps } from "../layouts/type"

interface TabItem {
  key: string
  label: string
  closable: boolean
}
const menuRoutes = routes.filter((route) => !route.hidden)

function getMainModulePath(path: string) {
  return (
    menuRoutes.find(
      (menu) =>
        menu.path !== "/" && menu.path && (path === menu.path || path.startsWith(`${menu.path}/`)),
    )?.path ?? "/"
  )
}

const getTitleFromPath = (path: string): string => {
  for (const menu of routes) {
    if (menu.path === path) return menu.label

    const child = menu.children?.find((item) => item.path === path)
    if (child) return child.label
  }
  return "新标签页"
}

export default function DefaultLayout({ children: content, actions }: LayoutProps) {
  const [collapsed, setCollapsed] = useState(true)
  const [moduleTabsMap, setModuleTabsMap] = useState<Map<string, TabItem[]>>(
    new Map([["/", [{ key: "/", label: getTitleFromPath("/"), closable: false }]]]),
  )
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const module = getMainModulePath(pathname)
  const tabs = moduleTabsMap.get(module) ?? []
  const moduleRoute = menuRoutes.find((route) => route.path === module)
  const children =
    moduleRoute && module !== "/"
      ? [
          ...(moduleRoute.component ? [moduleRoute] : []),
          ...(moduleRoute.children ?? []).filter((route) => !route.hidden),
        ]
      : []

  useEffect(() => {
    setModuleTabsMap((previous) => {
      const tabs = previous.get(module) ?? [
        { key: module, label: getTitleFromPath(module), closable: module !== "/" },
      ]
      if (previous.has(module) && tabs.some((tab) => tab.key === pathname)) return previous
      const next = tabs.some((tab) => tab.key === pathname)
        ? tabs
        : [
            ...tabs,
            { key: pathname, label: getTitleFromPath(pathname), closable: pathname !== module },
          ]
      return new Map(previous).set(module, next)
    })
  }, [pathname, module])

  const removeTab = (key: string) => {
    if (key === module && tabs.length === 1) return
    const next = tabs.filter((tab) => tab.key !== key)
    setModuleTabsMap((previous) => new Map(previous).set(module, next))
    if (key === pathname) navigate(next.at(-1)?.key ?? module)
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="z-20 flex shrink-0 flex-wrap items-center gap-3 border-b border-sidebar-border bg-sidebar px-4 py-3 text-sidebar-foreground">
        <Link to="/" className="mr-auto flex items-center gap-2 font-semibold tracking-tight">
          <AppLogo />
        </Link>
        <div className="flex items-center gap-2 md:order-3">
          {actions}
          <MessageBox />
          <ThemeSwitch />
        </div>
        <nav
          aria-label="主导航"
          className="order-4 flex w-full gap-1 overflow-x-auto md:order-2 md:w-auto"
        >
          {menuRoutes.map((menu) => (
            <Link
              key={menu.key}
              to={menu.path}
              aria-current={module === menu.path ? "page" : undefined}
              className={cn(
                "shrink-0 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-sidebar-accent hover:text-accent-foreground",
                module === menu.path &&
                  "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
              )}
            >
              {menu.label}
            </Link>
          ))}
        </nav>
      </header>
      <div className="flex min-h-0 flex-1">
        <aside
          aria-label="模块导航"
          className={cn(
            "flex shrink-0 flex-col border-r border-sidebar-border bg-sidebar p-2 text-sidebar-foreground transition-[width]",
            collapsed ? "w-14" : "w-44",
          )}
        >
          <nav className="flex-1 space-y-1">
            {children.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.key}
                  to={item.path}
                  end
                  title={item.label}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2 rounded-lg p-2 text-sm hover:bg-muted",
                      collapsed && "justify-center",
                      isActive && "bg-muted font-medium text-primary",
                    )
                  }
                >
                  <Icon className="size-4 shrink-0" />
                  <span className={collapsed ? "sr-only" : ""}>{item.label}</span>
                </NavLink>
              )
            })}
          </nav>
          <Button
            variant="ghost"
            size="icon"
            aria-label={collapsed ? "展开侧栏" : "收起侧栏"}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <nav
            aria-label="已打开页面"
            className="flex shrink-0 gap-1 overflow-x-auto border-b bg-card/60 px-3 pt-2"
          >
            {tabs.map((tab) => (
              <div
                key={tab.key}
                className={cn(
                  "flex shrink-0 items-center rounded-t-lg border border-b-0 text-sm",
                  pathname === tab.key
                    ? "bg-background text-primary"
                    : "border-transparent text-muted-foreground",
                )}
              >
                <Link
                  to={tab.key}
                  aria-current={pathname === tab.key ? "page" : undefined}
                  className="px-3 py-2"
                >
                  {tab.label}
                </Link>
                {tab.closable && (
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    className="mr-1"
                    aria-label={`关闭${tab.label}`}
                    onClick={() => removeTab(tab.key)}
                  >
                    <X />
                  </Button>
                )}
              </div>
            ))}
          </nav>
          <main
            data-slot="workspace-content"
            className="min-h-0 min-w-0 flex-1 overflow-auto bg-muted/20"
          >
            {content}
          </main>
        </div>
      </div>
    </div>
  )
}
