import { revalidateLogic, useForm, useSelector } from "@tanstack/react-form"
import { useState } from "react"

import { ConfirmDelete } from "@/components/confirm-delete"
import { type DataColumn, DataTable } from "@/components/data-table"
import { FilterPanel } from "@/components/filter-panel"
import { TablePagination } from "@/components/table-pagination"
import { Button } from "@/components/ui/button"
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useRoomMgt } from "@/features/management/hooks/useRoomMgt"
import type { Room } from "@/interface/room/type"
import { focusFirstInvalidField } from "@/lib/form-focus"
import { notify } from "@/lib/notify"

export default function RoomsMgtPage() {
  const { state, actions } = useRoomMgt({ messageApi: notify })
  const [query, setQuery] = useState({ roomName: "", roomId: "" })
  const form = useForm({
    defaultValues: { roomName: "", roomId: "" },
    validationLogic: revalidateLogic(),
    onSubmitInvalid: ({ formApi }) => focusFirstInvalidField(formApi.getAllErrors().fields),
    onSubmit: async ({ value, formApi }) => {
      const values = { roomName: value.roomName.trim(), roomId: value.roomId.trim() }
      try {
        const success = state.editingRoom
          ? await actions.handleUpdate(state.editingRoom.id, values)
          : await actions.handleCreate(values)
        if (success) {
          notify.success(state.editingRoom ? "更新成功" : "创建成功")
          actions.setIsModalVisible(false)
          actions.setEditingRoom(null)
          formApi.reset({ roomName: "", roomId: "" })
        }
      } catch (error) {
        console.error("Save room failed:", error)
        notify.error("保存房间失败")
      }
    },
  })

  const pending = useSelector(form.store, (formState) => formState.isSubmitting)
  const close = () => {
    if (pending) return
    actions.setIsModalVisible(false)
    actions.setEditingRoom(null)
    form.reset({ roomName: "", roomId: "" })
  }

  const columns: DataColumn<Room>[] = [
    { id: "id", label: "ID", sortPriority: 1, render: (row) => row.id },
    { id: "roomId", label: "房间号", sortPriority: 2, render: (row) => row.roomId },
    { id: "roomName", label: "房间名称", sortPriority: 3, render: (row) => row.roomName },
    { id: "createdAt", label: "创建时间", sortPriority: 4, render: (row) => row.createdAt },
    {
      id: "actions",
      label: "操作",
      render: (row) => (
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              actions.setEditingRoom(row)
              form.reset(
                { roomName: row.roomName, roomId: String(row.roomId) },
                { keepDefaultValues: true },
              )
              actions.setIsModalVisible(true)
            }}
          >
            编辑
          </Button>
          <ConfirmDelete
            title="确定要删除这个房间吗？"
            onConfirm={() => actions.handleDelete(row.id)}
          />
        </div>
      ),
    },
  ]
  return (
    <div className="page">
      <div className="flex items-center justify-between gap-3">
        <h1 className="page-heading">房间管理</h1>
        <Button
          onClick={() => {
            actions.setEditingRoom(null)
            form.reset({ roomName: "", roomId: "" })
            actions.setIsModalVisible(true)
          }}
        >
          添加房间
        </Button>
      </div>
      <FilterPanel>
        <form
          className="filter-grid"
          onSubmit={(event) => {
            event.preventDefault()
            actions.handleSearch({
              page: 1,
              pageSize: 10,
              roomName: query.roomName || undefined,
              roomId: query.roomId || undefined,
            })
          }}
        >
          <Field>
            <FieldLabel htmlFor="search-room-name">房间名称</FieldLabel>
            <Input
              id="search-room-name"
              placeholder="支持模糊搜索"
              value={query.roomName}
              onChange={(event) => setQuery({ ...query, roomName: event.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="search-room-id">房间ID</FieldLabel>
            <Input
              id="search-room-id"
              placeholder="输入房间ID"
              value={query.roomId}
              onChange={(event) => setQuery({ ...query, roomId: event.target.value })}
            />
          </Field>
          <div className="flex items-end gap-2">
            <Button type="submit">搜索</Button>
            <Button
              variant="outline"
              onClick={() => {
                setQuery({ roomName: "", roomId: "" })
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
        data={state.roomList}
        loading={state.loading}
        label="房间列表"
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
            <DialogTitle>{state.editingRoom ? "编辑房间" : "创建房间"}</DialogTitle>
            <DialogDescription>填写房间名称与房间号。</DialogDescription>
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
              name="roomName"
              validators={{
                onDynamic: ({ value }) => (value.trim() ? undefined : "请输入房间名称"),
              }}
            >
              {(field) => (
                <Field data-invalid={!field.state.meta.isValid}>
                  <FieldLabel htmlFor="edit-room-name">房间名称</FieldLabel>
                  <Input
                    id="edit-room-name"
                    name={field.name}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                    aria-invalid={!field.state.meta.isValid}
                    aria-describedby={
                      !field.state.meta.isValid ? "edit-room-name-error" : undefined
                    }
                  />
                  {!field.state.meta.isValid && (
                    <FieldError id="edit-room-name-error" role="alert">
                      {field.state.meta.errors.join("；")}
                    </FieldError>
                  )}
                </Field>
              )}
            </form.Field>
            <form.Field
              name="roomId"
              validators={{
                onDynamic: ({ value }) => (value.trim() ? undefined : "请输入房间号"),
              }}
            >
              {(field) => (
                <Field data-invalid={!field.state.meta.isValid}>
                  <FieldLabel htmlFor="edit-room-id">房间号</FieldLabel>
                  <Input
                    id="edit-room-id"
                    name={field.name}
                    placeholder="输入房间号"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                    aria-invalid={!field.state.meta.isValid}
                    aria-describedby={!field.state.meta.isValid ? "edit-room-id-error" : undefined}
                  />
                  {!field.state.meta.isValid && (
                    <FieldError id="edit-room-id-error" role="alert">
                      {field.state.meta.errors.join("；")}
                    </FieldError>
                  )}
                </Field>
              )}
            </form.Field>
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
