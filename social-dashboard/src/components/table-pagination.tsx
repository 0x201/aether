import { useState } from "react"

import { notify } from "@/lib/notify"

import { Button } from "./ui/button"
import { Input } from "./ui/input"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "./ui/pagination"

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
  const pages = Math.max(1, Math.ceil(total / pageSize))
  return (
    <Pagination
      aria-label="分页"
      className="pagination-container mx-0 flex-wrap items-center justify-between gap-3 text-sm"
    >
      <span className="text-muted-foreground">共 {total} 条记录</span>
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="每页条数"
          className="native-select w-auto"
          value={pageSize}
          onChange={(event) => onChange(1, Number(event.target.value))}
        >
          {[5, 10, 15, 20].map((size) => (
            <option key={size} value={size}>
              {size} / 页
            </option>
          ))}
        </select>
        <PaginationContent className="gap-2">
          <PaginationItem>
            <PaginationPrevious
              variant="outline"
              size="icon"
              text="上一页"
              aria-label="上一页"
              role="button"
              className="pl-0! [&>span]:hidden"
              disabled={page <= 1}
              onClick={() => onChange(page - 1)}
            />
          </PaginationItem>
          <PaginationItem>
            <span aria-live="polite">
              第 {page} / {pages} 页
            </span>
          </PaginationItem>
          <PaginationItem>
            <PaginationNext
              variant="outline"
              size="icon"
              text="下一页"
              aria-label="下一页"
              role="button"
              className="pr-0! [&>span]:hidden"
              disabled={page >= pages}
              onClick={() => onChange(page + 1)}
            />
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
