import { ApiPropertyOptional } from "@nestjs/swagger"
import { IsDateString, IsOptional } from "class-validator"

import { ITimeRangedQuery } from "@/src/common/interface/IPagedResult.interface.js"
import { PagedSortedAndFilteredResultQuery } from "@/src/common/queries/PagedResult.query.js"

export class RoleQuery extends PagedSortedAndFilteredResultQuery implements ITimeRangedQuery {
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startDate: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  endDate: string
}
