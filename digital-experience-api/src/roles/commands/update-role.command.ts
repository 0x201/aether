import { IsBoolean, IsString } from "class-validator"

export class UpdateRoleCommand {
  @IsString()
  name: string

  @IsBoolean()
  isActive: boolean
}
