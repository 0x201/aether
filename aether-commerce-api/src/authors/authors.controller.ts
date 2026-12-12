import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  ParseIntPipe,
  Delete,
  Query,
  HttpStatus,
  HttpException,
} from "@nestjs/common"
import { CommandBus, QueryBus } from "@nestjs/cqrs"
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger"

import { PagedResult, Result } from "@/src/common/response/Result.js"
import { Roles } from "@/src/roles/role.decorator.js"
import { RoleEnum } from "@/src/roles/role.enum.js"

import { AuthorsService } from "./authors.service.js"
import { CreateAuthorCommand } from "./commands/create-author.command.js"
import { DeleteAuthorCommand } from "./commands/delete-author.command.js"
import { UpdateAuthorCommand } from "./commands/update-author.command.js"
import { AuthorDto } from "./dtos/author.dto.js"
import { CreateAuthorDto } from "./dtos/create-author.dto.js"
import { UpdateAuthorDto } from "./dtos/update-author.dto.js"
import { Author } from "./entities/author.entity.js"
import { GetAuthorQuery } from "./queries/get-author.query.js"
import { GetAuthorsQuery } from "./queries/get-authors.query.js"

@Controller("authors")
@ApiTags("Authors")
@ApiBearerAuth()
export class AuthorsController {
  constructor(
    private commandBus: CommandBus,
    private queryBus: QueryBus,
  ) {}

  @Post()
  @Roles(RoleEnum.Admin)
  @ApiOperation({ summary: "Create a new book" })
  @ApiBody({ type: CreateAuthorDto })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: "Author created successfully",
    type: AuthorDto,
  })
  async create(@Body() createAuthorDto: CreateAuthorDto): Promise<AuthorDto> {
    const command = new CreateAuthorCommand(createAuthorDto)
    const author = (await this.commandBus.execute(command)) as Author
    return this.mapAuthorToAuthorDto(author)
  }

  @Get()
  @ApiOperation({ summary: "Get authors with paged list" })
  @ApiResponse({
    status: HttpStatus.OK,
    description: "Return authors with paged list",
    type: PagedResult<AuthorDto>,
  })
  async findAuthors(@Query() query: GetAuthorsQuery): Promise<PagedResult<AuthorDto>> {
    const [authors, totalCount] = (await this.queryBus.execute(query)) as [Author[], number]
    const dtos = this.mapAuthorsToAuthorDtos(authors)
    return new PagedResult<AuthorDto>(dtos, totalCount)
  }

  @Get(":id")
  @ApiOperation({ summary: "Get an author by id" })
  @ApiParam({ name: "id", description: "Author id" })
  @ApiResponse({
    status: HttpStatus.OK,
    description: "Return author by id",
    type: AuthorDto,
  })
  async findOne(@Param("id", ParseIntPipe) id: number) {
    const query = new GetAuthorQuery(id)
    const entity = (await this.queryBus.execute(query)) as Author
    if (!entity) {
      throw new HttpException(`Cannot find the entity with id ${id}`, 404)
    }
    return Result.success(this.mapAuthorToAuthorDto(entity))
  }

  @Patch(":id")
  @Roles(RoleEnum.Admin)
  async update(@Param("id", ParseIntPipe) id: number, @Body() updateAuthorDto: UpdateAuthorDto) {
    const command = new UpdateAuthorCommand(id, updateAuthorDto)
    return await this.commandBus.execute(command)
  }

  @Delete(":id")
  @Roles(RoleEnum.Admin)
  async remove(@Param("id", ParseIntPipe) id: number) {
    const command = new DeleteAuthorCommand(id)
    return await this.commandBus.execute(command)
  }

  private mapAuthorToAuthorDto(entity: Author): AuthorDto {
    const dto = new AuthorDto()
    dto.id = entity.id
    dto.firstName = entity.firstName
    dto.lastName = entity.lastName
    dto.isActive = entity.isActive
    return dto
  }

  private mapAuthorsToAuthorDtos(entities: Author[]): AuthorDto[] {
    return entities.map((author) => this.mapAuthorToAuthorDto(author))
  }
}
