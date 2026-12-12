import { BadRequestException } from "@nestjs/common"
import { isISO8601, ValidateBy, type ValidationOptions } from "class-validator"

const PRICE_PATTERN = /^(-?)(0|[1-9]\d{0,15})(?:\.(\d{1,2}))?$/
const PRICE_ERROR =
  "price must be a decimal with at most 16 integer digits and 2 decimal places; use a string for large amounts"
// At 2^46, adjacent JavaScript numbers are more than one cent apart.
const NUMERIC_PRICE_LIMIT = 2 ** 46
export const BOOK_DATE_PATTERN =
  /^(?!0000)\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/

function priceParts(value: unknown): RegExpExecArray | null {
  if (typeof value !== "string" && typeof value !== "number") {
    return null
  }
  if (typeof value === "number" && Math.abs(value) >= NUMERIC_PRICE_LIMIT) {
    return null
  }
  const parts = PRICE_PATTERN.exec(String(value))
  if (!parts) {
    return null
  }
  return parts
}

export function IsBookPrice(options?: ValidationOptions): PropertyDecorator {
  return ValidateBy(
    {
      name: "isBookPrice",
      validator: {
        validate: (value: unknown) => priceParts(value) !== null,
        defaultMessage: () => PRICE_ERROR,
      },
    },
    options,
  )
}

export function normalizeBookPrice(value: unknown): string {
  const parts = priceParts(value)
  if (!parts) {
    throw new BadRequestException(PRICE_ERROR)
  }
  const fraction = (parts[3] ?? "").padEnd(2, "0")
  const sign = parts[2] === "0" && fraction === "00" ? "" : parts[1]
  return `${sign}${parts[2]}.${fraction}`
}

export function normalizeBookPublishDate(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null
  }
  if (
    typeof value !== "string" ||
    !BOOK_DATE_PATTERN.test(value) ||
    !isISO8601(value, { strict: true, strictSeparator: true })
  ) {
    throw new BadRequestException(
      "publishDate must be a valid YYYY-MM-DD date or an ISO timestamp with a timezone",
    )
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException("pulishDate is in valid")
  }
  const result = date.toISOString().slice(0, 10)
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(result)) {
    throw new BadRequestException("publishDate must be between years 0001 and 9999")
  }

  return result
}
