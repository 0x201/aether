import { HubConnectionState } from "@microsoft/signalr"
import { Radio } from "lucide-react"
import { useState } from "react"

import { AsyncSearchCombobox } from "@/components/async-search-combobox"
import { DanmakuDisplay } from "@/components/DanmakuDisplay"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldLabel } from "@/components/ui/field"
import { useRoomOptions } from "@/hooks/useResourceOptions"
import { notify } from "@/lib/notify"
import { queryKeys } from "@/lib/query-client"
import type { RoomOption } from "@/types/room"

import { useRealtimeDanmaku } from "../hooks/useLiveDnamaku"

export default function LiveDanmakuPage() {
  const [selectedRoom, setSelectedRoom] = useState<RoomOption | null>(null)
  const { fetchOptions: fetchRoomOptions } = useRoomOptions(notify)
  const roomId = selectedRoom ? Number(selectedRoom.value) : null
  const [pending, setPending] = useState(false)
  const {
    connectionState,
    isJoined,
    danmakuList,
    startConnection,
    stopConnection,
    joinRoom,
    leaveRoom,
  } = useRealtimeDanmaku()
  const isConnected = connectionState === HubConnectionState.Connected
  const execute = async (action: () => Promise<void>, success: string, failure: string) => {
    setPending(true)
    try {
      await action()
      notify.success(success)
    } catch (error) {
      console.error(failure, error)
      notify.error(failure)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="page">
      <PageHeader
        title="实时弹幕"
        eyebrow="LIVE / MESSAGE STREAM"
        description="左侧管理连接与直播间，右侧持续查看实时推送的弹幕信息。"
        actions={
          <span
            role="status"
            className="flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs"
          >
            <span
              aria-hidden="true"
              className={`size-2 rounded-full ${isConnected ? "bg-success" : "bg-muted-foreground"}`}
            />
            {isConnected ? "已连接" : "未连接"}
            {isJoined ? "· 已加入房间" : ""}
          </span>
        }
      />
      <div className="grid min-w-0 flex-1 items-start gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="space-y-4 lg:sticky lg:top-6">
          <Card>
            <CardHeader>
              <CardTitle>连接与房间</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  disabled={pending || isConnected}
                  onClick={() =>
                    void execute(
                      startConnection,
                      "SignalR Connection Started",
                      "SignalR Connection Failed",
                    )
                  }
                >
                  建立连接
                </Button>
                <Button
                  variant="destructive"
                  disabled={pending || !isConnected}
                  onClick={() =>
                    void execute(
                      stopConnection,
                      "SignalR Connection Stopped",
                      "SignalR Connection Failed",
                    )
                  }
                >
                  断开连接
                </Button>
              </div>
              <Field>
                <FieldLabel htmlFor="live-room">房间ID</FieldLabel>
                <AsyncSearchCombobox
                  queryKey={queryKeys.rooms}
                  id="live-room"
                  fetchOptions={fetchRoomOptions}
                  placeholder="房间ID"
                  value={selectedRoom}
                  onChange={setSelectedRoom}
                  pageSize={10}
                  disabled={pending || isJoined}
                />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  disabled={pending || !isConnected || isJoined || !roomId}
                  onClick={() => {
                    if (roomId)
                      void execute(
                        () => joinRoom(roomId),
                        `Joined room: ${roomId}`,
                        "Failed to join room",
                      )
                  }}
                >
                  加入房间
                </Button>
                <Button
                  variant="destructive"
                  disabled={pending || !isConnected || !isJoined}
                  onClick={() => {
                    if (roomId !== null)
                      void execute(
                        async () => {
                          await leaveRoom(roomId)
                          setSelectedRoom(null)
                        },
                        `Left room: ${roomId}`,
                        "Failed to leave room",
                      )
                  }}
                >
                  离开房间
                </Button>
              </div>
            </CardContent>
          </Card>
          <div className="rounded-xl border bg-card/60 p-4">
            <h2 className="text-sm font-medium">开始监听</h2>
            <ol className="mt-3 space-y-3 text-xs leading-5 text-muted-foreground">
              <li>01 / 建立与服务器的实时连接。</li>
              <li>02 / 搜索并选择房间，加入直播间。</li>
              <li>03 / 新消息自动展示，支持滚动查看历史消息。</li>
            </ol>
          </div>
        </div>
        <section
          aria-label="实时消息工作区"
          className="flex h-[calc(100dvh-18rem)] min-h-128 min-w-0 flex-col overflow-hidden rounded-xl border bg-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Radio aria-hidden="true" className="size-4" />
              消息流
            </h2>
            <span className="text-xs tabular-nums text-muted-foreground">
              缓冲消息 {danmakuList.length} 条
            </span>
          </div>
          <div className="relative min-h-0 flex-1 p-4">
            <DanmakuDisplay danmakuList={danmakuList} autoScroll />
            {!danmakuList.length && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                <Radio aria-hidden="true" className="size-8 text-muted-foreground/50" />
                <p className="text-sm font-medium">等待弹幕消息</p>
                <p className="text-xs text-muted-foreground">
                  建立连接并加入房间后，消息将在这里实时呈现。
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
