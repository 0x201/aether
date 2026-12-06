import { ApiProperty } from "@nestjs/swagger"
import { IsBoolean, IsInt, IsString, Min } from "class-validator"

export class AuthorDto {
  @ApiProperty()
  @IsInt()
  @Min(1)
  id: number

  @ApiProperty()
  @IsString()
  firstName: string

  @ApiProperty()
  @IsString()
  lastName: string

  @ApiProperty()
  @IsBoolean()
  isActive: boolean
}
