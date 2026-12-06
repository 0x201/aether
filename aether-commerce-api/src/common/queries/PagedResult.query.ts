import { ApiProperty, ApiPropertyOptional, OmitType } from "@nestjs/swagger"
import { Transform, Type } from "class-transformer"
import { IsIn, IsInt, IsOptional, IsString, Min } from "class-validator"

class LimitedResultQuery {
  @ApiProperty({
    description: "The count of data per page",
    minimum: 1,
    default: 20,
    type: Number,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize: number = 10
}

class PagedResultQuery extends OmitType(LimitedResultQuery, []) {
  @ApiProperty({
    description: "The page index",
    minimum: 0,
    default: 0,
    type: Number,
  })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  page: number = 0
}

class PagedAndSortedResultQuery extends OmitType(PagedResultQuery, []) {
  @ApiPropertyOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.toLocaleLowerCase() : value))
  @IsIn(["asc", "desc"])
  order: string | null = "asc"
  @ApiPropertyOptional()
  @IsString()
  sorting: string | null = "id"
}

class PagedSortedAndFilteredResultQuery {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  filter?: string
  @ApiProperty({
    description: "The count of data per page",
    minimum: 1,
    default: 10,
    type: Number,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize: number = 10
  @ApiPropertyOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.toLocaleLowerCase() : value))
  @IsIn(["asc", "desc"])
  order: string | null = "asc"
  @ApiProperty({
    description: "The page index",
    minimum: 1,
    default: 1,
    type: Number,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1
  @ApiPropertyOptional()
  @IsString()
  sorting: string | null = "id"
}

export { PagedResultQuery, PagedSortedAndFilteredResultQuery, PagedAndSortedResultQuery }
