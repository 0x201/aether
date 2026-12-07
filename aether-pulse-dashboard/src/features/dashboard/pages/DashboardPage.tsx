import { cn } from "cn"
import {
  Activity,
  ArrowUpRight,
  Hash,
  LoaderCircle,
  MessageSquareText,
  Radio,
  RefreshCw,
  SlidersHorizontal,
  Users,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"

import { AsyncSearchCombobox } from "@/components/async-search-combobox"
import DanmakuChart from "@/components/danmaku-chart"
import { DateTimeRangePicker } from "@/components/date-time-range-picker"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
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
import { emptyDateTimeRange, parseDateTimeRange } from "@/lib/date-time-range"
import { notify } from "@/lib/notify"
import { queryKeys } from "@/lib/query-client"
import type { RoomOption } from "@/types/room"

import { useDashboardData } from "../hooks/useDashboardData"

import styles from "./DashboardPage.module.css"

type ColorMap = "theme" | "viridis" | "plasma" | "inferno" | "magma" | "cividis" | "rainbow"

export default function DashboardPage() {
  const [selectedColorMap, setSelectedColorMap] = useState<ColorMap>("theme")
  const [range, setRange] = useState(emptyDateTimeRange)
  const [room, setRoom] = useState<RoomOption | null>(null)
  const { state, actions } = useDashboardData({ messageApi: notify, defaultHours: 1 })
  const { stats, wordFreqs, loadingStats, loadingWordFreq } = state
  const cloudRef = useRef<HTMLDivElement>(null)
  const [cloudWidth, setCloudWidth] = useState(640)

  useEffect(() => {
    const container = cloudRef.current
    if (!container) return

    const obsever = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setCloudWidth(Math.floor(entry.contentRect.width))
    })
    obsever.observe(container)
    return () => obsever.disconnect()
  }, [])

  const cards = [
    {
      label: "弹幕总数",
      value: stats?.totalCount ?? 0,
      detail: "所选范围内的全部弹幕",
      icon: MessageSquareText,
      kind: "primary",
    },
    {
      label: "用户数",
      value: stats?.uniqueUsers ?? 0,
      detail: "参与发送弹幕的用户",
      icon: Users,
      kind: "users",
    },
    {
      label: "最活跃用户",
      value: stats?.topUsers?.[0]?.count ?? "N/A",
      detail: stats?.topUsers?.[0]?.userName ? `@${stats.topUsers[0].userName}` : "N/A",
      icon: ArrowUpRight,
      kind: "leader",
    },
    {
      label: "最活跃直播间",
      value: stats?.topRooms?.[0]?.count ?? "N/A",
      detail: stats?.topRooms?.[0]?.roomName ? `@${stats.topRooms[0].roomName}` : "N/A",
      icon: Radio,
      kind: "leader",
    },
  ]

  return (
    <div className={cn("page gap-7", styles.ambient)}>
      <PageHeader
        title="弹幕数据仪表板"
        description="从每一条弹幕，读懂直播间的互动脉搏。"
        eyebrow={
          <>
            <Activity aria-hidden="true" className="size-3 text-chart-2" />
            AETHER / ANALYTICS
          </>
        }
        actions={
          <Button variant="outline" onClick={actions.refreshData} disabled={state.loading}>
            <RefreshCw aria-hidden="true" className={state.loading ? "animate-spin" : ""} />
            {state.loading ? "正在刷新" : "刷新数据"}
          </Button>
        }
      />

      <Card
        size="sm"
        className="bg-position-[color-min(in_oklch,var(--muted)_45%,var(--card))] shadow-none ring-0"
      >
        <CardContent className="flex flex-wrap items-start gap-x-4 gap-y-3">
          <div className="flex h-8 shrink-0 items-center gap-2 text-[0.8125rem] font-semibold">
            <SlidersHorizontal aria-hidden="true" className="size-4" />
            <span>数据筛选</span>
          </div>
          <DateTimeRangePicker
            className="min-w-[min(100%,10rem)] max-w-[min(100%,16rem)] flex-[1.4_1_17rem]"
            value={range}
            onChange={(next) => {
              setRange(next)
              const parsed = parseDateTimeRange(next)
              if (!parsed.error) actions.setDateRange(parsed.params)
            }}
          />
          <Field className="min-w-[min(100%,10rem)] max-w-[min(100%,16rem)] flex-[1.4_1_12rem]">
            <FieldLabel htmlFor="dashboard-room">选择房间</FieldLabel>
            <AsyncSearchCombobox
              queryKey={queryKeys.rooms}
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
          <p className="flex min-w-0 max-w-[min(100%,16rem)] flex-[1_1_13rem] flex-col gap-1 text-xs text-muted-foreground">
            {range.start || range.end ? "自定义时间范围" : "默认统计上一完整小时"}
            <span className="mt-1.5 block truncate sm:ml-4 sm:inline xl:ml-0 xl:block">
              {room ? room.label : "全部直播间"}
            </span>
          </p>
        </CardContent>
      </Card>
      {state.error && (
        <p
          role="alert"
          className="rounded-xl border broder-destructive/30 bg-(--destructive-surface) px-4 py-3 text-sm text-destructive"
        >
          {state.error}
        </p>
      )}
      <div className="grid min-w-0 gap-6 2xl:grid-cols-[minmax(24rem,1fr)_minmax(0,2fr)]">
        <section
          aria-label="核心指标"
          className="grid gap-4 sm:grid-cols-[1.35fr_0.85fr] xl:grid-cols-[1.35fr_0.85fr_1fr_1fr] 2xl:grid-cols-[1.35fr_0.85fr]"
        >
          {cards.map((item) => (
            <Card
              key={item.label}
              role="region"
              aria-label={item.label}
              className={cn(
                "relative min-h-36 min-w-0 justify-between py-5 sm:min-h-42",
                item.kind === "primary" && [
                  "bg-primary text-primary-foreground",
                  styles.primaryMetric,
                ],
                item.kind === "users" &&
                  "bg-position-[color-min(in_oklch,var(--chart-2)_7%,var(--card))]",
              )}
              data-kind={item.kind}
              aria-busy={loadingStats}
            >
              <CardHeader className="flex items-center justify-between">
                <CardTitle
                  className={cn(
                    "text-[0.8125rem]",
                    item.kind === "primary" ? "text-inherit opacity-75" : "text-muted-foreground",
                  )}
                >
                  {item.label}
                </CardTitle>
                <item.icon
                  aria-hidden="true"
                  className={cn(
                    "size-4",
                    item.kind === "primary" ? "text-inheri opacity-75" : "text-muted-foreground",
                  )}
                />
              </CardHeader>
              <CardContent>
                {loadingStats ? (
                  <p
                    role="status"
                    className={cn(
                      "text-sm",
                      item.kind === "primary" ? "text-inherit opacity-75" : "text-muted-foreground",
                    )}
                  >
                    正在加载数据...
                  </p>
                ) : (
                  <>
                    <p className="text-[clamp(1.75rem,2.7vw,2.5rem)] leading-[1.2] font-semibold tracking-[-0.045em] wrap-anywhere tabular-nums">
                      {typeof item.value === "number" ? item.value.toLocaleString() : item.value}
                      {typeof item.value === "number" && (
                        <span className="ml-2 text-xs font-normal tracking-normal opacity-65">
                          {item.kind === "users" ? "人" : "条"}
                        </span>
                      )}
                    </p>
                    {item.detail && (
                      <p
                        className={cn(
                          "mt-2 truncate text-xs",
                          item.kind === "primary"
                            ? "text-inherit opacity-75"
                            : "text-muted-foreground",
                        )}
                        title={item.detail}
                      >
                        {item.detail}
                      </p>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          ))}
        </section>

        <section aria-labelledby="activity-heading" className="grid min-w-0 gap-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
            <h2 id="activity-heading" className="text-[0.9375rem] font-semibold">
              <span className="mr-2 font-mono text-[0.6875rem] font-normal text-muted-foreground">
                01
              </span>{" "}
              互动趋势
            </h2>
            <p className="text-xs text-muted-foreground">观察不同时段的弹幕活跃度</p>
          </div>
          <DanmakuChart
            className="h-full min-w-0"
            headerClassName="border-b pb-4"
            chartClassName="aspect-auto h-72 w-full"
            data={stats?.hourlyDistributions ?? []}
            transformFunction={(data) =>
              data.map((item) => ({ name: String(item.hour), value: item.count }))
            }
            title="弹幕时段分布图"
            color="var(--chart-1)"
            loading={loadingStats}
          />
        </section>
      </div>

      <section aria-labelledby="ranking-heading" className="grid min-w-0 gap-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
          <h2 id="ranking-heading" className="text-[0.9375rem] font-semibold">
            <span className="mr-2 font-mono text-[0.6875rem] font-normal text-muted-foreground">
              02
            </span>{" "}
            活跃排行
          </h2>
          <p className="text-xs text-muted-foreground">找到推动互动的用户与直播间</p>
        </div>
        <div className="grid min-w-0 gap-4 xl:grid-cols-2">
          <DanmakuChart
            className="h-full min-w-0"
            headerClassName="border-b pb-4"
            chartClassName="aspect-auto h-80 w-full"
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
            className="h-full min-w-0"
            headerClassName="border-b pb-4"
            chartClassName="aspect-auto h-80 w-full"
            data={stats?.topRooms ?? []}
            transformFunction={(data) =>
              data.map((item) => ({ name: item.roomName, value: item.count }))
            }
            title="Top 20 房间弹幕数"
            color="var(--chart-3)"
            loading={loadingStats}
            angle={-45}
          />
        </div>
      </section>

      <section aria-labelledby="topics-heading" className="grid min-w-0 gap-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
          <h2 id="topics-heading" className="text-[0.9375rem] font-semibold">
            <span className="mr-2 font-mono text-[0.6875rem] font-normal text-muted-foreground">
              03
            </span>{" "}
            大家在聊什么
          </h2>
          <p className="text-xs text-muted-foreground">高频词汇与话题热度一览</p>
        </div>
        <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <Card className="min-w-0">
            <CardHeader className="flex flex-wrap items-center justify-between gap-4">
              <CardTitle className="flex items-center gap-2">
                <Hash aria-hidden="true" className="size-4" />
                词云图
              </CardTitle>
              <Field className="w-auto gap-1.5">
                <FieldLabel
                  htmlFor="word-colormap"
                  className="text-[0.6875rem] text-muted-foreground"
                >
                  选择配色方案
                </FieldLabel>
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
              <div ref={cloudRef} className="min-w-0 overflow-hidden" aria-busy={loadingWordFreq}>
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
                    width={cloudWidth}
                    height={320}
                  />
                ) : (
                  <p className="flex h-80 items-center justify-centertext-muted-foreground">
                    暂无词云数据
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
          <DanmakuChart
            className="h-full min-w-0"
            headerClassName="border-b pb-4"
            chartClassName="aspect-auto h-80 w-full"
            data={wordFreqs?.slice(0, 20) ?? []}
            transformFunction={(data) =>
              data.map((item) => ({ name: item.word, value: item.count }))
            }
            title="词频统计Top20"
            color="var(--chart-4)"
            loading={loadingWordFreq}
            angle={-45}
          />
        </div>
      </section>
    </div>
  )
}
