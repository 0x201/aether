import { ApiProperty } from "@nestjs/swagger"

import { RoleDto } from "@/src/roles/dtos/role.dto.js"

export class MenuDto {
  @ApiProperty()
  id: number

  @ApiProperty()
  name: string

  @ApiProperty()
  title: string

  @ApiProperty({ type: String, nullable: true })
  icon: string | null

  @ApiProperty({ type: String, nullable: true })
  route: string | null

  @ApiProperty()
  order: number

  @ApiProperty({ type: Number, nullable: true })
  parentId: number | null

  @ApiProperty()
  isActive: boolean

  @ApiProperty()
  roles: RoleDto[]
}
