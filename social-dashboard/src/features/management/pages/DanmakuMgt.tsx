import { Button, Input } from "@base-ui/react"
import { revalidateLogic, useForm, useSelector } from "@tanstack/react-form"
import { useEffect, useState } from "react"

import { ConfirmDelete } from "@/components/confirm-delete"
import { CopyableText } from "@/components/copyable-text"
import { DataTable, type DataColumn } from "@/components/data-table"
import { DateTimeRangePicker } from "@/components/date-time-range-picker"
import { FilterPanel } from "@/components/filter-panel"
import { InfiniteScrollSelect } from "@/components/infinite-scroll-select"
import { TablePagination } from "@/components/table-pagination"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useDanmakuMgt } from "@/features/management/hooks/useDanmakuMgt"
import type { Danmaku } from "@/interface/danmaku/type"
import type { RoomOption } from "@/interface/room/type"
import { emptyDateTimeRange, parseDateTimeRange } from "@/lib/date-time-range"
import { focusFirstInvalidField } from "@/lib/form-focus"
import { notify } from "@/lib/notify"

type DanmakuFormValues = Pick<
  Danmaku,
  "userName" | "content" | "fanMedalName" | "fanMedalLevel" | "userLevel"
>

const defaultValues: DanmakuFormValues = {
  userName: "",
  content: "",
  fanMedalName: "",
  fanMedalLevel: undefined,
  userLevel: undefined,
}

export default function DanmakuMgtPage() {
  const { state, actions } = useDanmakuMgt({ messageApi: notify })
  const [query, setQuery] = useState({ userName: "", content: "" })
  const [room, setRoom] = useState<RoomOption | null>(null)
  const [range, setRange] = useState(emptyDateTimeRange)
  const form = useForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    onSubmitInvalid: ({ formApi }) => focusFirstInvalidField(formApi.getAllErrors().fields),
    onSubmit: async ({ value, formApi }) => {
      if (!state.editingDanmaku) {
        notify.error("未选择要编辑的弹幕")
        return
      }
      if (await actions.handleUpdate(state.editingDanmaku.id, value)) {
        actions.setIsModalVisible(false)
        actions.setEditingDanmaku(null)
        formApi.reset()
      }
    },
  })
  const { reset } = form
  useEffect(() => {
    if (state.editingDanmaku) {
      const { userName, content, fanMedalName, fanMedalLevel, userLevel } = state.editingDanmaku
      reset(
        { userName, content, fanMedalName, fanMedalLevel, userLevel },
        { keepDefaultValues: true },
      )
    }
  }, [state.editingDanmaku, reset])
  const pending = useSelector(form.store, (formState) => formState.isSubmitting)
  const levelBadge = (value: number | undefined, colors: Record<number, string>, text?: string) =>
    value ? (
      <Badge
        variant="secondary"
        className="status-badge"
        style={{
          backgroundColor: colors[Math.floor(value / 10)],
          color: colors[Math.floor(value / 10)] ? "var(--level-foreground)" : undefined,
        }}
      >
        {text ?? value}
      </Badge>
    ) : (
      "无"
    )

  const columns: DataColumn<Danmaku>[] = [
    { id: "id", label: "ID", sortPriority: 1, render: (row) => row.id },
    { id: "userId", label: "用户ID", render: (row) => <CopyableText text={row.userId} /> },
    { id: "userName", label: "用户名", render: (row) => <CopyableText text={row.userName} /> },
    {
      id: "content",
      label: "内容",
      render: (row) => <CopyableText text={row.content} tooltip={row.content} />,
    },
    {
      id: "fanMedalName",
      label: "粉丝牌",
      sortPriority: 5,
      render: (row) =>
        row.fanMedalName
          ? levelBadge(row.fanMedalLevel, state.medalLevelColors, row.fanMedalName)
          : "无",
    },
    {
      id: "fanMedalLevel",
      label: "粉丝牌等级",
      sortPriority: 4,
      render: (row) => levelBadge(row.fanMedalLevel, state.medalLevelColors),
    },
    {
      id: "userLevel",
      label: "用户等级",
      sortPriority: 3,
      render: (row) => levelBadge(row.userLevel, state.userLevelColors),
    },
    { id: "createdAt", label: "时间", sortPriority: 1, render: (row) => row.createdAt },
    {
      id: "roomId",
      label: "房间名称",
      sortPriority: 2,
      render: (row) => (row.roomId && row.roomName ? `${row.roomName}(${row.roomId})` : "无"),
    },
    {
      id: "actions",
      label: "操作",
      render: (row) => (
        <ConfirmDelete
          title="确定要删除这条弹幕吗？"
          onConfirm={() => actions.handleDelete(row.id)}
        />
      ),
    },
  ]

  const close = () => {
    if (!pending) {
      actions.setIsModalVisible(false)
      actions.setEditingDanmaku(null)
      form.reset()
    }
  }

  return (
    <div className="page">
      <h1 className="page-heading">弹幕管理</h1>
      <FilterPanel>
        <form
          className="filter-grid"
          onSubmit={(event) => {
            event.preventDefault()
            const parsed = parseDateTimeRange(range)
            if (parsed.error) {
              notify.warning(parsed.error)
              return
            }
            actions.handleSearch({
              page: 1,
              pageSize: 10,
              userName: query.userName || undefined,
              content: query.content || undefined,
              roomId: room?.value,
              ...parsed.params,
            })
          }}
        >
          <Field>
            <FieldLabel htmlFor="search-user">用户名</FieldLabel>
            <Input
              id="search-user"
              placeholder="精确匹配"
              value={query.userName}
              onChange={(event) => setQuery({ ...query, userName: event.target.value })}
            />
          </Field>
          <Field className="field">
            <FieldLabel htmlFor="search-content">弹幕内容</FieldLabel>
            <Input
              id="search-content"
              placeholder="支持模糊搜索"
              value={query.content}
              onChange={(event) => setQuery({ ...query, content: event.target.value })}
            />
          </Field>
          <Field className="field">
            <FieldLabel htmlFor="danmaku-room">房间ID</FieldLabel>
            <InfiniteScrollSelect
              id="danmaku-room"
              fetchOptions={actions.fetchRoomOptions}
              value={room}
              onChange={setRoom}
              placeholder="请输入房间ID或主播名"
              pageSize={10}
            />
          </Field>
          <DateTimeRangePicker value={range} onChange={setRange} />
          <div className="flex items-end gap-2">
            <Button type="submit">搜索</Button>
            <Button
              variant="outline"
              onClick={() => {
                setQuery({ userName: "", content: "" })
                setRoom(null)
                setRange(emptyDateTimeRange)
                actions.handleResetSearch()
              }}
            >
              重置
            </Button>
          </div>
        </form>
      </FilterPanel>
      <DataTable
        columns={columns}
        data={state.danmakuList}
        loading={state.loading}
        label="弹幕列表"
        onSortChange={actions.setSorter}
      />
      <TablePagination
        page={state.currentPage}
        pageSize={state.pageSize}
        total={state.total}
        onChange={actions.handlePageChange}
      />
      <Dialog
        open={state.isModalVisible}
        onOpenChange={(open) => {
          if (!open) close()
        }}
      >
        <DialogContent showCloseButton={!pending}>
          <DialogHeader>
            <DialogTitle>编辑弹幕</DialogTitle>
            <DialogDescription>更新弹幕内容与用户等级。</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              event.stopPropagation()
              void form.handleSubmit()
            }}
          >
            <form.Field
              name="userName"
              validators={{ onDynamic: ({ value }) => (value ? undefined : "请输入用户名") }}
            >
              {(field) => (
                <div className="field">
                  <Label htmlFor="edit-user">用户名</Label>
                  <Input
                    id="edit-user"
                    name={field.name}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                    aria-invalid={!field.state.meta.isValid}
                    aria-describedby={!field.state.meta.isValid ? "edit-user-error" : undefined}
                  />
                  {!field.state.meta.isValid && (
                    <p id="edit-user-error" role="alert" className="text-sm text-destructive">
                      {field.state.meta.errors.join("；")}
                    </p>
                  )}
                </div>
              )}
            </form.Field>
            <form.Field
              name="content"
              validators={{ onDynamic: ({ value }) => (value ? undefined : "请输入弹幕内容") }}
            >
              {(field) => (
                <div className="field">
                  <Label htmlFor="edit-content">内容</Label>
                  <Textarea
                    id="edit-content"
                    name={field.name}
                    rows={4}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                    aria-invalid={!field.state.meta.isValid}
                    aria-describedby={!field.state.meta.isValid ? "edit-content-error" : undefined}
                  />
                  {!field.state.meta.isValid && (
                    <p id="edit-content-error" role="alert" className="text-sm text-destructive">
                      {field.state.meta.errors.join("；")}
                    </p>
                  )}
                </div>
              )}
            </form.Field>
            <form.Field name="fanMedalName">
              {(field) => (
                <div className="field">
                  <Label htmlFor="edit-medal">粉丝牌名称</Label>
                  <Input
                    id="edit-medal"
                    name={field.name}
                    value={field.state.value ?? ""}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                </div>
              )}
            </form.Field>
            {(["fanMedalLevel", "userLevel"] as const).map((name) => (
              <form.Field
                key={name}
                name={name}
                validators={{
                  onDynamic: ({ value }) => {
                    if (value === undefined) return undefined
                    if (!Number.isFinite(value)) return "请输入有效的等级"
                    return value < 0 ? "等级不能小于 0" : undefined
                  },
                }}
              >
                {(field) => (
                  <div className="field">
                    <Label htmlFor={`edit-${name}`}>
                      {name === "fanMedalLevel" ? "粉丝牌等级" : "用户等级"}
                    </Label>
                    <Input
                      type="number"
                      min={0}
                      id={`edit-${name}`}
                      name={field.name}
                      value={field.state.value ?? ""}
                      onBlur={field.handleBlur}
                      onChange={(event) =>
                        field.handleChange(
                          event.target.value === "" ? undefined : Number(event.target.value),
                        )
                      }
                      aria-invalid={!field.state.meta.isValid}
                      aria-describedby={
                        !field.state.meta.isValid ? `edit-${name}-error` : undefined
                      }
                    />
                    {!field.state.meta.isValid && (
                      <p
                        id={`edit-${name}-error`}
                        role="alert"
                        className="text-sm text-destructive"
                      >
                        {field.state.meta.errors.join("；")}
                      </p>
                    )}
                  </div>
                )}
              </form.Field>
            ))}
            <DialogFooter>
              <Button variant="outline" disabled={pending} onClick={close}>
                取消
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "正在保存..." : "确定"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
