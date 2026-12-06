import { Play, RefreshCw, Square, X } from "lucide-react"

import { DataTable, type DataColumn } from "@/components/data-table"
import { DateTimeRangePicker } from "@/components/date-time-range-picker"
import { FilterPanel } from "@/components/filter-panel"
import InfiniteScrollSelect from "@/components/infinite-scroll-select"
import { TablePagination } from "@/components/table-pagination"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
      <h1 className="page-heading">弹幕捕获任务管理</h1>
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
      <div className="flex gap-2">
        <Button onClick={actions.openDialog}>
          <Play />
          启动新捕获任务
        </Button>
        <Button variant="outline" disabled={state.loading} onClick={() => void actions.fetchJobs()}>
          <RefreshCw />
          刷新
        </Button>
      </div>
      <FilterPanel>
        <form
          className="filter-grid"
          onSubmit={(event) => {
            event.preventDefault()
            actions.submitSearch()
          }}
        >
          <Field>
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
          <Field>
            <FieldLabel htmlFor="capture-search-room">房间ID</FieldLabel>
            <InfiniteScrollSelect
              id="capture-search-room"
              fetchOptions={actions.fetchRoomOptions}
              value={state.queryRoom}
              onChange={actions.setQueryRoom}
              placeholder="请输入房间ID或主播名"
              pageSize={10}
            />
          </Field>
          <DateTimeRangePicker value={state.dateRange} onChange={actions.setDateRange} />
          <div className="flex items-end gap-2">
            <Button type="submit">搜索</Button>
            <Button variant="outline" onClick={actions.resetSearch}>
              重置
            </Button>
          </div>
        </form>
      </FilterPanel>
      <DataTable
        columns={columns}
        data={state.jobList}
        loading={state.loading}
        label="捕获任务列表"
        onSortChange={actions.setSorter}
      />
      <TablePagination
        page={state.currentPage}
        pageSize={state.pageSize}
        total={state.total}
        onChange={actions.handlePageChange}
      />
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
                    <InfiniteScrollSelect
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
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
