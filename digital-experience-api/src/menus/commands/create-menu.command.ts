import { ApiProperty } from "@nestjs/swagger"
import { Type } from "class-transformer"
import { IsArray, IsInt, IsString, Min, ValidateNested } from "class-validator"

import { RoleDto } from "@/src/roles/dtos/role.dto.js"

export class CreateMenuCommand {
  @ApiProperty()
  @IsString()
  name: string

  @ApiProperty()
  @IsString()
  title: string

  @ApiProperty()
  @IsString()
  icon: string

  @ApiProperty()
  @IsString()
  route: string

  @ApiProperty()
  @IsInt()
  @Min(0)
  order: number

  @ApiProperty()
  @Min(0)
  parentId: number

  @ApiProperty()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RoleDto)
  roles: RoleDto[]
}
