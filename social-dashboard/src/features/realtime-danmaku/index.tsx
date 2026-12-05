import { Input } from "@base-ui/react"
import { HubConnectionState } from "@microsoft/signalr"
import { useState } from "react"

import { DanmakuDisplay } from "@/components/DanmakuDisplay"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { notify } from "@/lib/notify"

import { useRealtimeDanmaku } from "./hooks/useRealtimeDnamaku"

export default function RealtimeDanmakuView() {
  const [roomId, setRoomId] = useState<number | null>(null)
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
      <h1 className="page-heading">实时弹幕</h1>
      <Card>
        <CardHeader>
          <CardTitle>连接与房间</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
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
          <Input
            className="w-48"
            aria-label="房间ID"
            placeholder="房间ID"
            value={roomId ?? ""}
            onChange={(event) => {
              const number = Number(event.target.value)
              setRoomId(Number.isNaN(number) || event.target.value === "" ? null : number)
            }}
          />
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
                    setRoomId(null)
                  },
                  `Left room: ${roomId}`,
                  "Failed to leave room",
                )
            }}
          >
            离开房间
          </Button>
          <span role="status" className="text-sm text-muted-foreground">
            {isConnected ? "已连接" : "未连接"}
            {isJoined ? " · 已加入房间" : ""}
          </span>
        </CardContent>
      </Card>
      <div className="h-[60vh] min-h-72 rounded-xl border bg-card p-4">
        <DanmakuDisplay danmakuList={danmakuList} autoScroll />
      </div>
    </div>
  )
}
