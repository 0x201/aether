import { ApiProperty } from "@nestjs/swagger"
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

  @ApiProperty({ type: String, nullable: true, required: false })
  @IsOptional()
  @IsString()
  icon?: string | null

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

  @ApiProperty({
    type: Number,
    nullable: true,
    required: false,
    description: "Omit to retain the parent; null or legacy 0 moves the menus to the root.",
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  parentId?: number | null

  @ApiProperty({ type: String, nullable: true, required: false })
  @IsOptional()
  @IsString()
  route?: string | null

  @IsOptional()
  @IsString()
  title: string
}
