import { createBrowserRouter } from "react-router-dom"

import DefaultLayout from "@/app/layouts/DefaultLayout"
import Home from "@/app/pages/Home"
import NotFound from "@/app/pages/NotFound"
import CapturePage from "@/features/capture"
import DashboardPage from "@/features/dashboard"
import DanmakuMgtPage from "@/features/management/pages/DanmakuMgt"
import RoomsMgtPage from "@/features/management/pages/RoomsMgt"
import RealtimeDanmakuView from "@/features/realtime-danmaku"

export const router = createBrowserRouter([
  {
    path: "/",
    element: <DefaultLayout />,
    children: [
      { index: true, element: <Home /> },
      {
        path: "dashboard",
        children: [{ index: true, element: <DashboardPage /> }],
      },
      {
        path: "capture",
        children: [{ index: true, element: <CapturePage /> }],
      },
      {
        path: "management",
        children: [
          { index: true, element: <DanmakuMgtPage /> },
          { path: "rooms", element: <RoomsMgtPage /> },
        ],
      },
      {
        path: "realtime-danmaku",
        children: [{ index: true, element: <RealtimeDanmakuView /> }],
      },
      { path: "*", element: <NotFound /> },
    ],
  },
])
