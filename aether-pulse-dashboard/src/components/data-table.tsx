import {
  columnVisibilityFeature,
  metaHelper,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type CellContext,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table"
import { cn } from "cn"
import { ArrowDown, ArrowUp, ArrowUpDown, LoaderCircle } from "lucide-react"
import { useMemo, useState, type ReactNode } from "react"

import { buildSorter } from "@/util"

import { Button } from "./ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table"

export interface DataColumn<T> {
  id: Extract<keyof T, string> | "actions"
  label: string
  sortPriority?: number
  render: (row: T) => ReactNode
}

function createDataTableFeatures<T extends { id: number }>() {
  return tableFeatures({
    columnVisibilityFeature,
    rowSortingFeature,
    columnMeta: metaHelper<{ renderRow: (row: T) => ReactNode }>(),
  })
}

function DataTableCell<T extends { id: number }>({
  column,
  row,
}: CellContext<ReturnType<typeof createDataTableFeatures<T>>, T>) {
  const renderRow = column.columnDef.meta?.renderRow
  if (!renderRow) throw new Error(`Missing cell renderer for column ${column.id}`)
  return renderRow(row.original)
}

export function DataTable<T extends { id: number }>({
  columns,
  data,
  loading,
  label,
  onSortChange,
  className,
}: {
  columns: DataColumn<T>[]
  data: T[]
  loading: boolean
  label: string
  onSortChange: (sorter: string) => void
  className?: string
}) {
  const [sorting, setSorting] = useState<SortingState>([])
  const features = useMemo(() => createDataTableFeatures<T>(), [])
  const definitions = useMemo<ColumnDef<typeof features, T>[]>(
    () =>
      columns.map((column) => ({
        id: column.id,
        header: column.label,
        accessorFn: (row) => (column.id === "actions" ? undefined : row[column.id]),
        enableSorting: column.sortPriority !== undefined,
        meta: { renderRow: column.render },
        cell: DataTableCell<T>,
      })),
    [columns],
  )

  const table = useTable({
    features,
    data,
    columns: definitions,
    getRowId: (row) => String(row.id),
    manualSorting: true,
    sortDescFirst: false,
    state: { sorting },
    onSortingChange: (updater) => {
      const next = typeof updater === "function" ? updater(sorting) : updater
      setSorting(next)
      const ordered = [...next].sort(
        (a, b) =>
          (columns.find((column) => column.id === b.id)?.sortPriority ?? 0) -
          (columns.find((column) => column.id === a.id)?.sortPriority ?? 0),
      )
      onSortChange(
        buildSorter(
          ordered.map((sort) => ({
            field: sort.id,
            order: sort.desc ? "descend" : "ascend",
          })),
        ),
      )
    },
  })

  return (
    <div className={cn("overflow-hidden rounded-xl border bg-card", className)}>
      <Table aria-label={label} aria-busy={loading}>
        <TableHeader className="bg-muted/40">
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id}>
              {group.headers.map((header) => {
                const direction = header.column.getIsSorted()
                return (
                  <TableHead
                    key={header.id}
                    aria-sort={
                      direction === "asc"
                        ? "ascending"
                        : direction === "desc"
                          ? "descending"
                          : undefined
                    }
                  >
                    {header.column.getCanSort() ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => header.column.toggleSorting(undefined, true)}
                        title="点击切换排序，可同时排序多列"
                      >
                        <table.FlexRender header={header} />
                        {direction === "asc" ? (
                          <ArrowUp />
                        ) : direction === "desc" ? (
                          <ArrowDown />
                        ) : (
                          <ArrowUpDown />
                        )}
                      </Button>
                    ) : (
                      <table.FlexRender header={header} />
                    )}
                  </TableHead>
                )
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id}>
              {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id}>
                  <table.FlexRender cell={cell} />
                </TableCell>
              ))}
            </TableRow>
          ))}
          {!data.length && (
            <TableRow>
              <TableCell
                colSpan={columns.length}
                className="h-24 text-center text-muted-foreground"
              >
                {loading ? "正在加载数据..." : "暂无数据"}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      {loading && (
        <div
          role="status"
          className="flex items-center justify-center gap-2 border-t p-2 text-sm text-muted-foreground"
        >
          <LoaderCircle className="size-4 animate-spin" />
          正在加载数据...
        </div>
      )}
    </div>
  )
}
