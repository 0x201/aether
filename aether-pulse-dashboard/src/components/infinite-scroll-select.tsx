import { LoaderCircle } from "lucide-react"
import { useState, useRef, useCallback, useEffect, type ReactNode } from "react"

import { Button } from "./ui/button"
import { Combobox, ComboboxInput, ComboboxContent, ComboboxList, ComboboxItem } from "./ui/combobox"

interface Option {
  label: string
  value: string
}

export interface InfiniteScrollSelectProps<T extends Option> {
  fetchOptions: (
    page: number,
    pageSize: number,
    search?: string,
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

function InfiniteScrollSelect<T extends Option>({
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
}: InfiniteScrollSelectProps<T>) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [options, setOptions] = useState<T[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const request = useRef(0)
  const loadingRef = useRef(false)
  const pageRef = useRef(0)
  const countRef = useRef(0)

  const load = useCallback(
    async (page: number) => {
      if (loadingRef.current) return
      loadingRef.current = true
      const version = request.current
      setLoading(true)
      setError(false)
      try {
        const response = await fetchOptions(page, pageSize, search)
        if (version !== request.current) return
        setOptions((previous) => {
          const merged = new Map(
            (page === 1 ? [] : previous).map((option) => [option.value, option]),
          )
          response.data.forEach((option) => merged.set(option.value, option))
          return [...merged.values()]
        })
        countRef.current =
          page === 1 ? response.data.length : countRef.current + response.data.length
        pageRef.current = page
        setHasMore(response.data.length > 0 && countRef.current < response.total)
      } catch (cause) {
        if (version !== request.current) return
        console.error("Failed to fetch options:", cause)
        setError(true)
      } finally {
        if (version === request.current) {
          loadingRef.current = false
          setLoading(false)
        }
      }
    },
    [fetchOptions, pageSize, search],
  )

  useEffect(() => {
    ++request.current
    loadingRef.current = false
    pageRef.current = 0
    countRef.current = 0
    setOptions([])
    setHasMore(true)
    setError(false)
    setLoading(open)
    if (!open) return
    const timer = setTimeout(() => {
      void load(1)
    }, debounceTimeout)
    return () => {
      clearTimeout(timer)
      ++request.current
    }
  }, [open, load, debounceTimeout])

  return (
    <Combobox
      disabled={disabled}
      items={options}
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
              !error
            )
              void load(pageRef.current + 1)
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
              onClick={() => void load(pageRef.current + 1)}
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

export { InfiniteScrollSelect }
export default InfiniteScrollSelect
