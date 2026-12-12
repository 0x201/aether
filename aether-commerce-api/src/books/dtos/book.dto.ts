import { ApiProperty } from "@nestjs/swagger"

import { AuthorDto } from "@/src/authors/dtos/author.dto.js"

export class BookDto {
  @ApiProperty()
  id: number
  @ApiProperty()
  isbn: string
  @ApiProperty()
  title: string
  @ApiProperty({
    type: String,
    example: "19.99",
    description: "Exact deciaml price with two decimal places.",
  })
  price: string
  @ApiProperty({ type: String, nullable: true })
  description: string | null
  @ApiProperty({ type: String, nullable: true })
  publishDate: string | null
  @ApiProperty()
  isActive: boolean

  @ApiProperty()
  authors: AuthorDto[]
}
