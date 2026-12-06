import { ChevronLeft, ChevronRight } from "lucide-react"
import { useId, useState } from "react"

import { notify } from "@/lib/notify"

import { Button } from "./ui/button"
import { Field, FieldLabel } from "./ui/field"
import { Input } from "./ui/input"
import { Pagination, PaginationContent, PaginationItem } from "./ui/pagination"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select"

const pageSizeOptions = [5, 10, 15, 20].map((size) => ({ value: size, label: `${size} / 页` }))

export function TablePagination({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number
  pageSize: number
  total: number
  onChange: (page: number, pageSize?: number) => void
}) {
  const [jump, setJump] = useState("")
  const pageSizeId = useId()
  const pages = Math.max(1, Math.ceil(total / pageSize))
  return (
    <Pagination
      aria-label="分页"
      className="pagination-container mx-0 flex-wrap items-center justify-between gap-3 text-sm"
    >
      <span className="text-muted-foreground">共 {total} 条记录</span>
      <div className="flex flex-wrap items-center gap-2">
        <Field orientation="horizontal" className="w-auto">
          <FieldLabel htmlFor={pageSizeId} className="sr-only">
            每页条数
          </FieldLabel>
          <Select
            items={pageSizeOptions}
            value={pageSize}
            onValueChange={(value) => {
              if (value !== null) onChange(1, value)
            }}
          >
            <SelectTrigger id={pageSizeId}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {pageSizeOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <PaginationContent className="gap-2">
          <PaginationItem>
            <Button
              variant="outline"
              size="icon"
              aria-label="上一页"
              disabled={page <= 1}
              onClick={() => onChange(page - 1)}
            >
              <ChevronLeft />
            </Button>
          </PaginationItem>
          <PaginationItem>
            <span aria-live="polite">
              第 {page} / {pages} 页
            </span>
          </PaginationItem>
          <PaginationItem>
            <Button
              variant="outline"
              size="icon"
              aria-label="下一页"
              disabled={page >= pages}
              onClick={() => onChange(page + 1)}
            >
              <ChevronRight />
            </Button>
          </PaginationItem>
        </PaginationContent>
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            const target = Number(jump)
            if (!Number.isInteger(target) || target < 1 || target > pages) {
              notify.warning(`请输入 1 至 ${pages} 之间的页码`)
              return
            }
            onChange(target)
            setJump("")
          }}
        >
          <Input
            className="w-16"
            type="number"
            min={1}
            max={pages}
            aria-label="跳转页码"
            value={jump}
            onChange={(event) => setJump(event.target.value)}
          />
          <Button type="submit" variant="outline">
            跳转
          </Button>
        </form>
      </div>
    </Pagination>
  )
}
