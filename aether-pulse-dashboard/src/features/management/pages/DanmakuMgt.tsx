import { revalidateLogic, useForm, useSelector } from "@tanstack/react-form"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"

import { AsyncSearchCombobox } from "@/components/async-search-combobox"
import { ConfirmDelete } from "@/components/confirm-delete"
import { CopyableText } from "@/components/copyable-text"
import { DataTable, type DataColumn } from "@/components/data-table"
import { DateTimeRangePicker } from "@/components/date-time-range-picker"
import { PageHeader } from "@/components/page-header"
import { TablePagination } from "@/components/table-pagination"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle } from "@/components/ui/card"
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
import { Textarea } from "@/components/ui/textarea"
import { useDanmakuMgt } from "@/features/management/hooks/useDanmakuMgt"
import { emptyDateTimeRange, parseDateTimeRange } from "@/lib/date-time-range"
import { focusFirstInvalidField } from "@/lib/form-focus"
import { notify } from "@/lib/notify"
import { queryKeys } from "@/lib/query-client"
import type { Danmaku } from "@/types/danmaku"
import type { RoomOption } from "@/types/room"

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
      <PageHeader
        title="弹幕管理"
        eyebrow="DATA / MESSAGES"
        description="检索用户发言、查看弹幕内容，在同一工作区管理直播数据。"
        actions={
          <Button variant="outline" nativeButton={false} render={<Link to="/management/rooms" />}>
            管理直播间
          </Button>
        }
      />
      <form
        className="flex flex-wrap items-end gap-3"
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
        <Field className="min-w-[min(100%,8rem)] max-w-[min(100%,12rem)] flex-[1_1_10rem]">
          <FieldLabel htmlFor="search-user">用户名</FieldLabel>
          <Input
            id="search-user"
            placeholder="精确匹配"
            value={query.userName}
            onChange={(event) => setQuery({ ...query, userName: event.target.value })}
          />
        </Field>
        <Field className="min-w-[min(100%,8rem)] max-w-[min(100%,14rem)] flex-[1_1_10rem]">
          <FieldLabel htmlFor="search-content">弹幕内容</FieldLabel>
          <Input
            id="search-content"
            placeholder="支持模糊搜索"
            value={query.content}
            onChange={(event) => setQuery({ ...query, content: event.target.value })}
          />
        </Field>
        <Field className="min-w-[min(100%,10rem)] max-w-[min(100%,16rem)] flex-[1_1_12rem]">
          <FieldLabel htmlFor="danmaku-room">房间ID</FieldLabel>
          <AsyncSearchCombobox
            queryKey={queryKeys.rooms}
            id="danmaku-room"
            fetchOptions={actions.fetchRoomOptions}
            value={room}
            onChange={setRoom}
            placeholder="请输入房间ID或主播名"
            pageSize={10}
          />
        </Field>
        <DateTimeRangePicker
          value={range}
          onChange={setRange}
          className="min-w-[min(100%,16rem)] max-w-[min(100%,28rem)] flex-[1_1_17rem]"
        />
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

      <Card className="min-w-0 gap-0 overflow-hidden pb-0">
        <CardHeader className="flex flex-wrap items-center justify-between gap-2 border-b pb-4">
          <CardTitle>弹幕列表</CardTitle>
          <span className="text-xs tabular-nums text-muted-foreground">
            本页 {state.danmakuList.length} 条 · 共 {state.total ?? 0} 条
          </span>
        </CardHeader>
        <DataTable
          className="rounded-none border-0"
          columns={columns}
          data={state.danmakuList}
          loading={state.loading}
          label="弹幕列表"
          onSortChange={actions.setSorter}
        />
        <div className="border-t bg-muted/20 p-4">
          <TablePagination
            page={state.currentPage}
            pageSize={state.pageSize}
            total={state.total ?? 0}
            onChange={actions.handlePageChange}
          />
        </div>
      </Card>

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
                <Field data-invalid={!field.state.meta.isValid}>
                  <FieldLabel htmlFor="edit-user">用户名</FieldLabel>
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
                    <FieldError id="edit-user-error" role="alert">
                      {field.state.meta.errors.join("；")}
                    </FieldError>
                  )}
                </Field>
              )}
            </form.Field>
            <form.Field
              name="content"
              validators={{ onDynamic: ({ value }) => (value ? undefined : "请输入弹幕内容") }}
            >
              {(field) => (
                <Field data-invalid={!field.state.meta.isValid}>
                  <FieldLabel htmlFor="edit-content">内容</FieldLabel>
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
                    <FieldError id="edit-content-error" role="alert">
                      {field.state.meta.errors.join("；")}
                    </FieldError>
                  )}
                </Field>
              )}
            </form.Field>
            <form.Field name="fanMedalName">
              {(field) => (
                <Field>
                  <FieldLabel htmlFor="edit-medal">粉丝牌名称</FieldLabel>
                  <Input
                    id="edit-medal"
                    name={field.name}
                    value={field.state.value ?? ""}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                </Field>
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
                  <Field data-invalid={!field.state.meta.isValid}>
                    <FieldLabel htmlFor={`edit-${name}`}>
                      {name === "fanMedalLevel" ? "粉丝牌等级" : "用户等级"}
                    </FieldLabel>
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
                      <FieldError id={`edit-${name}-error`} role="alert">
                        {field.state.meta.errors.join("；")}
                      </FieldError>
                    )}
                  </Field>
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
