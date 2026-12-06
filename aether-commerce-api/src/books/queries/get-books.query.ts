import { ApiPropertyOptional } from "@nestjs/swagger"
import { Type } from "class-transformer"
import { IsDateString, IsInt, IsOptional, Min } from "class-validator"

import { ITimeRangedQuery } from "@/src/common/interface/IPagedResult.interface.js"
import { PagedSortedAndFilteredResultQuery } from "@/src/common/queries/PagedResult.query.js"

export class GetBooksQuery extends PagedSortedAndFilteredResultQuery implements ITimeRangedQuery {
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startDate: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  endDate: string

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  authorId: number | null
}
