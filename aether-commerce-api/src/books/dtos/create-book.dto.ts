import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger"
import { Type } from "class-transformer"
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsDateString,
  IsArray,
  Matches,
  ValidateNested,
} from "class-validator"

import { AuthorDto } from "@/src/authors/dtos/author.dto.js"

import { BOOK_DATE_PATTERN, IsBookPrice } from "../book-values.js"

export class CreateBookDto {
  @ApiProperty({ description: "Book Title" })
  @IsString()
  title: string

  @ApiProperty({ description: "ISBN" })
  @IsString()
  isbn: string

  @ApiPropertyOptional({ type: String, nullable: true, description: "Book Description" })
  @IsOptional()
  @IsString()
  description?: string | null

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description:
      "YYYY-MM-DD; legacy ISO timestamps with a timezone are normalized to their UTC date",
  })
  @IsOptional()
  @Matches(BOOK_DATE_PATTERN)
  @IsDateString({ strict: true, strictSeparator: true })
  publishDate?: string | null

  @ApiProperty({
    description: "Exact decimal price. Numeric input is supported only within safe cent precision.",
    oneOf: [
      { type: "string", example: "19.99" },
      { type: "number", example: 19.99 },
    ],
  })
  @IsBookPrice()
  price: string | number

  @ApiProperty({ description: "Author List" })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AuthorDto)
  authors: AuthorDto[]

  @ApiPropertyOptional({ description: "Is Active" })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean
}
