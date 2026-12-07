import { IsString } from "class-validator"

export class CreateRoleCommand {
  @IsString()
  name: string
}
