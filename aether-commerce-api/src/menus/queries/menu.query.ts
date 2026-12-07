import { ApiPropertyOptional } from "@nestjs/swagger"
import { IsOptional, IsString } from "class-validator"

import { PagedSortedAndFilteredResultQuery } from "@/src/common/queries/PagedResult.query.js"

export class MenuQuery extends PagedSortedAndFilteredResultQuery {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name: string | null
}
