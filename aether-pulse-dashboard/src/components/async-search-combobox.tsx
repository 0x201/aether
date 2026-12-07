import { useInfiniteQuery, type QueryKey } from "@tanstack/react-query"
import { LoaderCircle } from "lucide-react"
import { useMemo, useState, useRef, useEffect, type ReactNode } from "react"

import { Button } from "./ui/button"
import { Combobox, ComboboxInput, ComboboxContent, ComboboxList, ComboboxItem } from "./ui/combobox"

interface Option {
  label: string
  value: string
}

export interface AsyncSearchComboboxProps<T extends Option> {
  queryKey: QueryKey
  fetchOptions: (
    page: number,
    pageSize: number,
    search?: string,
    signal?: AbortSignal,
  ) => Promise<{ data: T[]; total: number }>
  value?: T | null
  onChange?: (value: T | null) => void
  placeholder?: string
  id?: string
  debounceTimeout?: number
  pageSize?: number
  allowClear?: boolean
  disabled?: boolean
  itemRender?: (option: T) => ReactNode
  footer?: ReactNode
}

function AsyncSearchCombobox<T extends Option>({
  queryKey,
  fetchOptions,
  value = null,
  onChange,
  placeholder,
  id,
  debounceTimeout = 300,
  pageSize = 20,
  allowClear = true,
  disabled = false,
  itemRender,
  footer,
}: AsyncSearchComboboxProps<T>) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search)
    }, debounceTimeout)
    return () => clearTimeout(timer)
  }, [search, debounceTimeout])

  const query = useInfiniteQuery({
    queryKey: [...queryKey, "options", { pageSize, search: debouncedSearch }],
    enabled: open,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => fetchOptions(pageParam, pageSize, debouncedSearch, signal),
    getNextPageParam: (lastPage, pages) => {
      const loadedValues = new Set(pages.flatMap((page) => page.data.map((option) => option.value)))
      return lastPage.data.length > 0 && loadedValues.size < lastPage.total
        ? pages.length + 1
        : undefined
    },
  })

  const options = useMemo(() => {
    const merged = new Map<string, T>()
    query.data?.pages.forEach((page) =>
      page.data.forEach((option) => merged.set(option.value, option)),
    )
    return [...merged.values()]
  }, [query.data])
  const isDebouncing = search !== debouncedSearch
  const visibleOptions = isDebouncing ? [] : options
  const loading = open && (isDebouncing || query.isFetching)
  const error = !isDebouncing && query.isError && !query.isFetching
  const hasMore = !isDebouncing && query.hasNextPage === true

  useEffect(() => {
    if (!open || isDebouncing || !query.hasNextPage || query.isFetching || query.isError) return

    const list = listRef.current
    if (list && list.clientHeight > 0 && list.scrollHeight <= list.clientHeight + 10) {
      void query.fetchNextPage()
    }
  }, [
    open,
    isDebouncing,
    options,
    query.hasNextPage,
    query.isFetching,
    query.isError,
    query.fetchNextPage,
  ])

  return (
    <Combobox
      disabled={disabled}
      items={visibleOptions}
      value={value}
      onValueChange={(option) => onChange?.(option)}
      filter={null}
      itemToStringLabel={(option) => option.label}
      isItemEqualToValue={(a, b) => a.value === b.value}
      open={open}
      onOpenChange={setOpen}
      onInputValueChange={(text, details) => {
        if (details.reason === "input-change" || details.reason === "input-clear") setSearch(text)
      }}
    >
      <ComboboxInput
        id={id}
        placeholder={placeholder}
        showClear={allowClear}
        disabled={disabled}
        className="w-full"
      />
      <ComboboxContent>
        <ComboboxList
          onScroll={(event) => {
            const target = event.currentTarget
            if (
              target.scrollHeight - target.scrollTop <= target.clientHeight + 10 &&
              hasMore &&
              !error &&
              !query.isFetching
            )
              void query.fetchNextPage()
          }}
        >
          {(option: T) => (
            <ComboboxItem key={option.value} value={option}>
              {itemRender ? itemRender(option) : option.label}
            </ComboboxItem>
          )}
        </ComboboxList>
        {loading && (
          <p role="status" className="flex items-center justify-center gap-2 p-2 text-sm">
            <LoaderCircle className="size-4 animate-spin" />
            正在加载...
          </p>
        )}
        {!loading && !error && !options.length && (
          <p className="p-3 text-center text-sm text-muted-foreground">暂无结果</p>
        )}
        {error && (
          <div role="alert" className="p-2 text-sm text-destructive">
            获取选项失败，请重试
            <Button
              variant="outline"
              className="ml-2"
              onClick={() =>
                void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())
              }
            >
              重试
            </Button>
          </div>
        )}
        {footer && <div className="border-t p-3">{footer}</div>}
      </ComboboxContent>
    </Combobox>
  )
}

export { AsyncSearchCombobox }
export default AsyncSearchCombobox
