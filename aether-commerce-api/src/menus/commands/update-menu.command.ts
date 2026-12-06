import { Type } from "class-transformer"
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from "class-validator"

import { RoleDto } from "@/src/roles/dtos/role.dto.js"

export class UpdateMenuCommand {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RoleDto)
  roles: RoleDto[]

  @IsOptional()
  @IsString()
  icon: string

  @IsOptional()
  @IsBoolean()
  isActive: boolean

  @IsOptional()
  @IsString()
  name: string

  @IsOptional()
  @IsInt()
  @Min(0)
  order: number

  @IsOptional()
  @IsInt()
  @Min(0)
  parentId: number

  @IsOptional()
  @IsString()
  route: string

  @IsOptional()
  @IsString()
  title: string
}
