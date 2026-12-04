import { IsInt, IsString, Min } from "class-validator"

export class RoleDto {
  @IsInt()
  @Min(1)
  id: number

  @IsString()
  name: string
}
