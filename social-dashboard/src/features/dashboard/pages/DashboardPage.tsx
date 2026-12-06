import { LoaderCircle } from "lucide-react"
import { useState } from "react"

import { DanmakuChart } from "@/components/danmaku-chart"
import { DateTimeRangePicker } from "@/components/date-time-range-picker"
import { InfiniteScrollSelect } from "@/components/infinite-scroll-select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { colormapOptions, WordCloud } from "@/components/word-cloud"
import type { RoomOption } from "@/interface/room/type"
import { emptyDateTimeRange, parseDateTimeRange } from "@/lib/date-time-range"
import { notify } from "@/lib/notify"

import { useDashboardData } from "../hooks/useDashboardData"

type ColorMap = "theme" | "viridis" | "plasma" | "inferno" | "magma" | "cividis" | "rainbow"

export default function DashboardPage() {
  const [selectedColorMap, setSelectedColorMap] = useState<ColorMap>("theme")
  const [range, setRange] = useState(emptyDateTimeRange)
  const [room, setRoom] = useState<RoomOption | null>(null)
  const { state, actions } = useDashboardData({ messageApi: notify, defaultHours: 1 })
  const { stats, wordFreqs, loadingStats, loadingWordFreq } = state
  const cards = [
    { label: "弹幕总数", value: stats?.totalCount ?? 0 },
    { label: "用户数", value: stats?.uniqueUsers ?? 0 },
    {
      label: "最活跃用户",
      value: stats?.topUsers?.[0]?.count ?? "N/A",
      detail: stats?.topUsers?.[0]?.userName ? `@${stats.topUsers[0].userName}` : "N/A",
    },
    {
      label: "最活跃直播间",
      value: stats?.topRooms?.[0]?.count ?? "N/A",
      detail: stats?.topRooms?.[0]?.roomName ? `@${stats.topRooms[0].roomName}` : "N/A",
    },
  ]
  return (
    <div className="page">
      <h1 className="page-heading">弹幕数据仪表板</h1>
      <Card>
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <DateTimeRangePicker
            value={range}
            onChange={(next) => {
              setRange(next)
              const parsed = parseDateTimeRange(next)
              if (!parsed.error) actions.setDateRange(parsed.params)
            }}
          />
          <Field>
            <FieldLabel htmlFor="dashboard-room">选择房间</FieldLabel>
            <InfiniteScrollSelect
              id="dashboard-room"
              fetchOptions={actions.fetchRoomOptions}
              value={room}
              pageSize={10}
              placeholder="请输入房间ID或主播名"
              onChange={(option) => {
                setRoom(option)
                actions.handleRoomChange(option ? Number(option.value) : null)
              }}
            />
          </Field>
        </CardContent>
      </Card>
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((item) => (
          <Card key={item.label}>
            <CardHeader>
              <CardTitle className="text-sm text-muted-foreground">{item.label}</CardTitle>
            </CardHeader>
            <CardContent>
              {loadingStats ? (
                <p role="status" className="text-sm text-muted-foreground">
                  正在加载数据...
                </p>
              ) : (
                <>
                  <p className="text-3xl font-semibold tabular-nums">
                    {typeof item.value === "number" ? item.value.toLocaleString() : item.value}
                  </p>
                  {item.detail && (
                    <p className="mt-2 truncate text-sm text-muted-foreground">{item.detail}</p>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <DanmakuChart
          data={stats?.hourlyDistributions ?? []}
          transformFunction={(data) =>
            data.map((item) => ({ name: String(item.hour), value: item.count }))
          }
          title="弹幕时段分布图"
          color="var(--chart-1)"
          loading={loadingStats}
        />
        <DanmakuChart
          data={stats?.topUsers ?? []}
          transformFunction={(data) =>
            data.map((item) => ({ name: item.userName, value: item.count }))
          }
          title="Top 20 用户弹幕数"
          color="var(--chart-2)"
          loading={loadingStats}
          angle={-45}
        />
        <DanmakuChart
          data={stats?.topRooms ?? []}
          transformFunction={(data) =>
            data.map((item) => ({ name: item.roomName, value: item.count }))
          }
          title="Top 20 房间弹幕数"
          color="var(--chart-3)"
          loading={loadingStats}
          angle={-45}
        />
        <DanmakuChart
          data={wordFreqs?.slice(0, 20) ?? []}
          transformFunction={(data) => data.map((item) => ({ name: item.word, value: item.count }))}
          title="词频统计Top20"
          color="var(--chart-4)"
          loading={loadingWordFreq}
          angle={-45}
        />
      </div>
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>词云图</CardTitle>
          <Field orientation="horizontal" className="w-auto">
            <FieldLabel htmlFor="word-colormap">选择配色方案</FieldLabel>
            <Select<ColorMap>
              items={colormapOptions}
              value={selectedColorMap}
              onValueChange={(value) => {
                if (value !== null) setSelectedColorMap(value)
              }}
            >
              <SelectTrigger id="word-colormap">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {colormapOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </CardHeader>
        <CardContent>
          {loadingWordFreq ? (
            <p
              role="status"
              className="flex h-64 items-center justify-center gap-2 text-muted-foreground"
            >
              <LoaderCircle className="size-5 animate-spin" />
              正在生成词云...
            </p>
          ) : wordFreqs?.length ? (
            <WordCloud
              words={wordFreqs.map((item) => ({ text: item.word, size: item.count }))}
              colormap={selectedColorMap === "theme" ? "viridis" : selectedColorMap}
            />
          ) : (
            <p className="py-16 text-center text-muted-foreground">暂无词云数据</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
