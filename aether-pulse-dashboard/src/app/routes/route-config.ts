import {
  BarChart3,
  FileQuestionMark,
  House,
  List,
  Radar,
  Radio,
  ServerCrash,
  type LucideIcon,
} from "lucide-react"
import { lazy, type ComponentType } from "react"

export interface AppRoute {
  key: string
  label: string
  group: string
  icon: LucideIcon
  path: string
  description?: string
  component?: ComponentType
  hidden?: boolean
  children?: AppRoute[]
}

export const routes: AppRoute[] = [
  {
    key: "home",
    label: "首页",
    group: "工作台",
    icon: House,
    path: "/",
    component: lazy(() => import("@/app/pages/Home")),
  },
  {
    key: "dashboard",
    label: "数据展览",
    group: "工作台",
    icon: BarChart3,
    path: "/dashboard",
    component: lazy(() => import("@/features/dashboard")),
  },
  {
    key: "capture",
    label: "弹幕捕获",
    group: "工作台",
    icon: Radar,
    path: "/capture",
    component: lazy(() => import("@/features/capture")),
  },
  {
    key: "management",
    label: "弹幕管理",
    group: "数据管理",
    icon: List,
    path: "/management",
    component: lazy(() => import("@/features/management/pages/DanmakuMgt")),
    children: [
      {
        key: "rooms",
        label: "房间管理",
        group: "数据管理",
        icon: House,
        path: "/management/rooms",
        component: lazy(() => import("@/features/management/pages/RoomsMgt")),
      },
    ],
  },
  {
    key: "realtime-danmaku",
    label: "实时弹幕",
    group: "工作台",
    icon: Radio,
    path: "/realtime-danmaku",
    component: lazy(() => import("@/features/realtime-danmaku")),
  },
  {
    key: "server-error",
    label: "Server error",
    group: "System",
    icon: ServerCrash,
    path: "/500",
    hidden: true,
    component: lazy(() => import("@/app/pages/ServerErrorPage")),
  },
  {
    key: "not-found",
    label: "Not found",
    group: "System",
    icon: FileQuestionMark,
    path: "*",
    hidden: true,
    component: lazy(() => import("@/app/pages/NotFoundPage")),
  },
]
