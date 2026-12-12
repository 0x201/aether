import { ApiProperty } from "@nestjs/swagger"
import { Type } from "class-transformer"
import { IsArray, IsInt, IsOptional, IsString, Min, ValidateNested } from "class-validator"

import { RoleDto } from "@/src/roles/dtos/role.dto.js"

export class CreateMenuCommand {
  @ApiProperty()
  @IsString()
  name: string

  @ApiProperty()
  @IsString()
  title: string

  @ApiProperty({ type: String, nullable: true, required: false })
  @IsOptional()
  @IsString()
  icon?: string | null

  @ApiProperty({ type: String, nullable: true, required: false })
  @IsOptional()
  @IsString()
  route?: string | null

  @ApiProperty()
  @IsInt()
  @Min(0)
  order: number

  @ApiProperty({
    type: Number,
    nullable: true,
    required: false,
    description: "Parent menu ID; null for a root menu. Legacy 0 is accepted as null.",
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  parentId?: number | null

  @ApiProperty()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RoleDto)
  roles: RoleDto[]
}
