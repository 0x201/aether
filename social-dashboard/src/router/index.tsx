import { createBrowserRouter } from "react-router-dom";

import DefaultLayout from "@/src/layouts/DefaultLayout";
import CaptureView from "@/src/features/capture";
import Dashboard from "@/src/features/dashboard";
import HomeView from "@/src/app/pages/home";
import DanmakuMgt from "@/src/features/management/DanmakuMgt";
import RoomsMgt from "@/src/features/management/RoomsMgt";
import NotFound from "@/src/app/pages/NotFound";
import RealtimeDanmakuView from "@/src/features/realtime-danmaku";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <DefaultLayout />,
    children: [
      { index: true, element: <HomeView /> },
      {
        path: "dashboard",
        children: [
          { index: true, element: <Dashboard /> },
          //   { path: "analytics", element: <DashboardAnalytics /> },
        ],
      },
      {
        path: "capture",
        children: [
          { index: true, element: <CaptureView /> },
          //   { path: "setting", element: <CaptureSetting /> },
        ],
      },
      {
        path: "management",
        children: [
          { index: true, element: <DanmakuMgt /> },
          { path: "rooms", element: <RoomsMgt /> },
        ],
      },
      {
        path: "realtime-danmaku",
        children: [
          { index: true, element: <RealtimeDanmakuView /> },
          //   { path: "broadcast", element: <RealtimeBroadcast /> },
        ],
      },
      { path: "*", element: <NotFound /> },
    ],
  },
]);
