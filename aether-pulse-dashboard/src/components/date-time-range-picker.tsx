import { format, isValid } from "date-fns"
import { zhCN } from "date-fns/locale"
import { CalendarDays } from "lucide-react"
import { useId, useRef } from "react"

import { type DateTimeRange, parseDateTimeRange } from "@/lib/date-time-range"

import { Button } from "./ui/button"
import { Calendar } from "./ui/calendar"
import { Field, FieldError, FieldLabel } from "./ui/field"
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover"

export function DateTimeRangePicker({
  value,
  onChange,
}: {
  value: DateTimeRange
  onChange: (range: DateTimeRange) => void
}) {
  const id = useId()
  const popoverRef = useRef<HTMLDivElement>(null)
  const { error } = parseDateTimeRange(value)
  const start = value.start ? new Date(value.start) : undefined
  const end = value.end ? new Date(value.end) : undefined
  const from = start && isValid(start) ? start : undefined
  const to = end && isValid(end) ? end : undefined

  return (
    <Field data-invalid={!!error} aria-labelledby={`${id}-label`}>
      <FieldLabel id={`${id}-label`} htmlFor={id}>
        时间范围
      </FieldLabel>
      <Popover>
        <PopoverTrigger
          render={
            <Button
              id={id}
              variant="outline"
              aria-labelledby={`${id}-label ${id}-value`}
              aria-invalid={!!error}
              aria-describedby={error ? `${id}-error` : undefined}
            />
          }
        >
          <CalendarDays />
          <span id={`${id}-value`}>
            {from
              ? to
                ? `${format(from, "yyyy-MM-dd")} - ${format(to, "yyyy-MM-dd")}`
                : format(from, "yyyy-MM-dd")
              : "选择日期范围"}
          </span>
        </PopoverTrigger>
        <PopoverContent ref={popoverRef} align="start" className="w-auto p-0">
          <Calendar
            mode="range"
            locale={zhCN}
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
        </PopoverContent>
      </Popover>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
      {(value.start || value.end) && (
        <Button variant="ghost" size="xs" onClick={() => onChange({ start: "", end: "" })}>
          清空时间
        </Button>
      )}
    </Field>
  )
}
