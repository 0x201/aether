import { Play, RefreshCw, Square, X } from "lucide-react"

import AsyncSearchCombobox from "@/components/async-search-combobox"
import { DataTable, type DataColumn } from "@/components/data-table"
import { DateTimeRangePicker } from "@/components/date-time-range-picker"
import { PageHeader } from "@/components/page-header"
import { TablePagination } from "@/components/table-pagination"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { notify } from "@/lib/notify"
import { queryKeys } from "@/lib/query-client"

import { STATUS_CONFIG } from "../constants"
import { useCaptureMgt } from "../hooks/useCaptureMgt"
import type { CaptureJob } from "../types"

const statusOptions = [
  { value: "", label: "请选择状态" },
  ...Object.entries(STATUS_CONFIG).map(([value, item]) => ({ value, label: item.text })),
]

export default function CapturePage() {
  const { state, actions, form } = useCaptureMgt({ messageApi: notify })
  const durationOptions = [
    { value: "", label: "自定义时长" },
    ...state.durationPresets.map((duration) => ({
      value: String(duration),
      label: `${duration / 3600}小时`,
    })),
  ]
  const columns: DataColumn<CaptureJob>[] = [
    { id: "id", label: "ID", sortPriority: 1, render: (row) => row.id },
    { id: "roomId", label: "房间ID", sortPriority: 2, render: (row) => row.roomId },
    { id: "roomName", label: "房间名称", sortPriority: 3, render: (row) => row.roomName },
    {
      id: "status",
      label: "状态",
      sortPriority: 4,
      render: (row) => (
        <Badge className="status-badge" data-tone={STATUS_CONFIG[row.status]?.tone ?? "neutral"}>
          {STATUS_CONFIG[row.status]?.text ?? row.status}
        </Badge>
      ),
    },
    { id: "duration", label: "持续时间(秒)", render: (row) => row.duration },
    { id: "startTime", label: "开始时间", render: (row) => row.startTime },
    { id: "endTime", label: "结束时间", sortPriority: 5, render: (row) => row.endTime ?? "N/A" },
    { id: "createdAt", label: "创建时间", sortPriority: 6, render: (row) => row.createdAt },
    {
      id: "actions",
      label: "操作",
      render: (row) => (
        <Button
          variant="destructive"
          size="sm"
          disabled={!actions.canStopJob(row)}
          onClick={() => void actions.stopJob(row)}
        >
          <Square />
          {state.stoppingJobId === row.id ? "正在停止..." : "停止"}
        </Button>
      ),
    },
  ]

  return (
    <div className="page">
      <PageHeader
        title="弹幕捕获任务管理"
        eyebrow="OPERATIONS / CAPTURE"
        description="启动新的采集任务，跟踪执行状态，集中管理每一次直播数据捕获。"
        actions={
          <>
            <Button onClick={actions.openDialog}>
              <Play />
              启动新的捕获任务
            </Button>
            <Button
              variant="outline"
              disabled={state.loading}
              onClick={() => void actions.fetchJobs()}
            >
              <RefreshCw />
              刷新
            </Button>
          </>
        }
      />
      {state.isCaptureSuccess && (
        <div
          role="status"
          className="flex items-center justify-between rounded-lg border bg-(--success-surface) p-3 text-sm"
        >
          {state.captureStartRes}
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="关闭捕获结果"
            onClick={actions.clearCaptureSuccess}
          >
            <X />
          </Button>
        </div>
      )}
      <section aria-label="捕获任务概览" className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "任务总数", value: state.total, detail: "当前筛选条件下的任务" },
          {
            label: "本页运行中",
            value: state.jobList.filter((job) => job.status === "Running").length,
            detail: "正在采集直播弹幕",
          },
          {
            label: "本页已完成",
            value: state.jobList.filter((job) => job.status === "Completed").length,
            detail: "已结束的数据采集",
          },
        ].map((item) => (
          <Card key={item.label}>
            <CardContent className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-medium">{item.label}</p>
                <p className="text-xs text-muted-foreground">{item.detail}</p>
              </div>
              <p
                className="text-3xl font-semibold tracking-tight tabular-nums"
                aria-busy={state.loading}
              >
                {state.loading ? "-" : item.value.toLocaleString()}
              </p>
            </CardContent>
          </Card>
        ))}
      </section>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          actions.submitSearch()
        }}
      >
        <Field className="min-w-[min(100%,8rem)] max-w-[min(100%,12rem)] flex-[1_1_9rem]">
          <FieldLabel htmlFor="capture-status">状态</FieldLabel>
          <Select
            items={statusOptions}
            value={state.filterStatus}
            onValueChange={(value) => actions.setFilterStatus(value ?? "")}
          >
            <SelectTrigger id="capture-status" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {statusOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field className="min-w-[min(100%,10rem)] max-w-[min(100%,16rem)] flex-[1_1_12rem]">
          <FieldLabel htmlFor="capture-search-room">房间ID</FieldLabel>
          <AsyncSearchCombobox
            queryKey={queryKeys.rooms}
            id="capture-search-room"
            fetchOptions={actions.fetchRoomOptions}
            value={state.queryRoom}
            onChange={actions.setQueryRoom}
            placeholder="请输入房间ID或主播名"
            pageSize={10}
          />
        </Field>
        <DateTimeRangePicker
          value={state.dateRange}
          onChange={actions.setDateRange}
          className="min-w-[min(100%,16rem)] max-w-[min(100%,28rem)] flex-[1_1_17rem]"
        />
        <div className="flex items-end gap-2">
          <Button type="submit">搜索</Button>
          <Button variant="outline" onClick={actions.resetSearch}>
            重置
          </Button>
        </div>
      </form>
      <Card className="min-w-0 gap-0 overflow-hidden pb-0">
        <CardHeader className="flex flex-wrap items-center justify-between gap-2 border-b pb-4">
          <CardTitle>捕获任务列表</CardTitle>
          <span className="text-xs text-muted-foreground">查看进度与执行记录</span>
        </CardHeader>
        <DataTable
          className="rounded-none border-0"
          columns={columns}
          data={state.jobList}
          loading={state.loading}
          label="捕获任务列表"
          onSortChange={actions.setSorter}
        />
        <div className="border-t bg-muted/20 p-4">
          <TablePagination
            page={state.currentPage}
            pageSize={state.pageSize}
            total={state.total}
            onChange={actions.handlePageChange}
          />
        </div>
      </Card>

      <Dialog open={state.isDialogOpen} onOpenChange={actions.handleDialogOpenChange}>
        <DialogContent className="sm:max-w-lg" showCloseButton={!state.isSubmitting}>
          <DialogHeader>
            <DialogTitle>新建弹幕捕获任务</DialogTitle>
            <DialogDescription>选择直播间与捕获时长，或手动输入。</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              event.stopPropagation()
              void actions.submitCapture()
            }}
          >
            <form.Field name="roomId">
              {(field) => (
                <>
                  <Field>
                    <FieldLabel htmlFor="capture-room">房间ID</FieldLabel>
                    <AsyncSearchCombobox
                      queryKey={queryKeys.rooms}
                      id="capture-room"
                      fetchOptions={actions.fetchRoomOptions}
                      value={state.selectedRoom}
                      pageSize={10}
                      placeholder="请输入房间ID或主播名"
                      onChange={actions.selectRoom}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="manual-room">或手动输入房间ID</FieldLabel>
                    <Input
                      id="manual-room"
                      name={field.name}
                      placeholder="手动输入房间ID，例如：123456"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(event) => actions.setManualRoomId(event.target.value)}
                      aria-invalid={!field.state.meta.isValid}
                      aria-describedby={!field.state.meta.isValid ? "manual-room-error" : undefined}
                    />

                    {!field.state.meta.isValid && (
                      <FieldError id="manual-room-error" role="alert">
                        {field.state.meta.errors.join("；")}
                      </FieldError>
                    )}
                  </Field>
                </>
              )}
            </form.Field>
            <form.Field name="duration">
              {(field) => (
                <>
                  <Field>
                    <FieldLabel htmlFor="duration-preset">时长预设</FieldLabel>
                    <Select
                      items={durationOptions}
                      id="duration-preset"
                      value={state.durationPreset}
                      onValueChange={(value) => actions.setDurationPreset(value ?? "")}
                    >
                      <SelectTrigger id="duration-preset" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {durationOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field data-invalid={!field.state.meta.isValid}>
                    <FieldLabel htmlFor="duration-seconds">捕获时长(秒)</FieldLabel>
                    <Input
                      id="duration-seconds"
                      name={field.name}
                      type="number"
                      min={1}
                      value={state.durationInputValue}
                      onBlur={field.handleBlur}
                      onChange={(event) => actions.setDurationSeconds(event.target.value)}
                      aria-invalid={!field.state.meta.isValid}
                      aria-describedby={
                        !field.state.meta.isValid ? "duration-seconds-error" : undefined
                      }
                    />
                    {!field.state.meta.isValid && (
                      <FieldError id="duration-seconds-error" role="alert">
                        {field.state.meta.errors.join("；")}
                      </FieldError>
                    )}
                  </Field>
                </>
              )}
            </form.Field>
            <DialogFooter>
              <Button variant="outline" disabled={state.isSubmitting} onClick={actions.closeDialog}>
                取消
              </Button>
              <Button type="submit" disabled={state.isSubmitting}>
                {state.isSubmitting ? "正在启动..." : "开始捕获"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
