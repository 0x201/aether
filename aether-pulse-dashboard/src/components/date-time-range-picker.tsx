import { cn } from "cn"
import { format, isValid } from "date-fns"
import { zhCN } from "date-fns/locale"
import { CalendarDays, X } from "lucide-react"
import { useId } from "react"

import { type DateTimeRange, parseDateTimeRange } from "@/lib/date-time-range"

import { Button } from "./ui/button"
import { Calendar } from "./ui/calendar"
import { Field, FieldError, FieldLabel } from "./ui/field"
import { Input } from "./ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover"

export function DateTimeRangePicker({
  value,
  onChange,
  className,
}: {
  value: DateTimeRange
  onChange: (range: DateTimeRange) => void
  className?: string
  orientation?: "vertical" | "horizontal"
}) {
  const id = useId()
  const { error } = parseDateTimeRange(value)
  const start = value.start ? new Date(value.start) : undefined
  const end = value.end ? new Date(value.end) : undefined
  const from = start && isValid(start) ? start : undefined
  const to = end && isValid(end) ? end : undefined

  return (
    <Field
      className={cn("min-w-0", className)}
      data-invalid={!!error}
      aria-labelledby={`${id}-label`}
    >
      <FieldLabel id={`${id}-label`} htmlFor={id}>
        时间范围
      </FieldLabel>
      <div className="flex min-w-0 flex-nowrap items-center gap-1">
        <Popover>
          <PopoverTrigger
            render={
              <Button
                id={id}
                variant="outline"
                className="min-w-0 flex-1 justify-start"
                aria-labelledby={`${id}-label ${id}-value`}
                aria-invalid={!!error}
                aria-describedby={error ? `${id}-error` : undefined}
              />
            }
          >
            <CalendarDays />
            <span id={`${id}-value`} className="truncate">
              {from
                ? to
                  ? `${format(from, "yyyy-MM-dd HH:mm:ss")} - ${format(to, "yyyy-MM-dd HH:mm:ss")}`
                  : format(from, "yyyy-MM-dd HH:mm:ss")
                : "选择日期和时间范围"}
            </span>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="max-h-(--available-height) w-auto min-w-64 max-w-[calc(100vw-2rem)] gap-0 overflow-y-auto p-0"
          >
            <Calendar
              className="mx-auto"
              mode="range"
              showOutsideDays={false}
              locale={zhCN}
              captionLayout="dropdown"
              labels={{
                labelYearDropdown: () => "选择年份",
                labelMonthDropdown: () => "选择月份",
              }}
              autoFocus
              defaultMonth={from ?? to}
              selected={from || to ? { from, to } : undefined}
              onSelect={(range) =>
                onChange({
                  start: range?.from
                    ? `${format(range.from, "yyyy-MM-dd")}T${value.start.split("T")[1] || "00:00:00"}`
                    : "",
                  end: range?.to
                    ? `${format(range.to, "yyyy-MM-dd")}T${value.end.split("T")[1] || "00:00:00"}`
                    : "",
                })
              }
              numberOfMonths={2}
            />
            <div className="grid grid-cols-1 gap-3 border-t p-3 md:grid-cols-2">
              {(["start", "end"] as const).map((key) => {
                const date = key === "start" ? from : to
                const label = key === "start" ? "开始时间" : "结束时间"
                return (
                  <Field key={key} aria-labelledby={`${id}-${key}-label`}>
                    <FieldLabel id={`${id}-${key}-label`} htmlFor={`${id}-${key}-0`}>
                      {label}
                    </FieldLabel>
                    <Input
                      id={`${id}=${key}`}
                      type="time"
                      step={1}
                      disabled={!date}
                      value={date ? format(date, "HH:mm:ss") : ""}
                      className="appearance-none bg-background tabular-nums [&::-webkit-calendar-picker-indicator]:hidden [&:-webkit-calendar-picker-indicator]:appearance-none"
                      aria-invalid={!!error}
                      aria-describedby={error ? `${id}-error` : undefined}
                      onChange={(event) => {
                        if (!date) return
                        onChange({
                          ...value,
                          [key]: `${format(date, "yyyy-MM-dd")}T${event.target.value || "00:00:00"}`,
                        })
                      }}
                    />
                  </Field>
                )
              })}
            </div>
          </PopoverContent>
        </Popover>
        {(value.start || value.end) && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="清空时间"
            title="清空时间"
            onClick={() => onChange({ start: "", end: "" })}
          >
            <X />
          </Button>
        )}
      </div>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  )
}
