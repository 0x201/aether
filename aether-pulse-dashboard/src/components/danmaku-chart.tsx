import { cn } from "cn"
import { LoaderCircle } from "lucide-react"
import { useMemo } from "react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import { m } from "@/i18n"

import { Card, CardContent, CardHeader, CardTitle } from "./ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from "./ui/chart"

export interface TransformedDataItem {
  name: string
  value: number
  tooltipContent?: string
}

export interface DanmakuChartProps<T> {
  data: T[]
  transformFunction: (data: T[]) => TransformedDataItem[]
  title: string
  color: string
  loading: boolean
  angle?: number
  xAxisLabel?: string
  yAxisLabel?: string
  className?: string
  headerClassName?: string
  chartClassName?: string
}

export default function DanmakuChart<T>({
  data,
  transformFunction,
  title,
  color,
  loading,
  angle = 0,
  className,
  headerClassName,
  chartClassName,
}: DanmakuChartProps<T>) {
  const transformedData = useMemo(() => transformFunction(data), [data, transformFunction])
  const config = { value: { label: m.danmaku_chart_bar_label(), color } } satisfies ChartConfig

  return (
    <Card className={className}>
      <CardHeader className={headerClassName}>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div
            role="status"
            className={cn(
              "flex h-96 items-center justify-center gap-2 text-muted-foreground",
              chartClassName,
            )}
          >
            <LoaderCircle className="size-5 animate-spin" />
            正在加载数据...
          </div>
        ) : data.length ? (
          <ChartContainer
            config={config}
            className={cn("h-125 w-full", chartClassName)}
            aria-label={title}
          >
            <BarChart accessibilityLayer data={transformedData} barSize={30}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="name"
                angle={angle}
                textAnchor="end"
                tickMargin={25}
                height={100}
                interval={0}
                tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
              />
              <YAxis tick={{ fill: "var(--muted-foreground)" }} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} verticalAlign="top" />
              <Bar dataKey="value" fill="var(--color-value)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ChartContainer>
        ) : (
          <p
            className={cn(
              "flex h-96 items-center justify-center text-muted-foreground",
              chartClassName,
            )}
          >
            {m.danmaku_chart_no_data()}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
