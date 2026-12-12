import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Query,
  Res,
  HttpStatus,
  NotFoundException,
} from "@nestjs/common"
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from "@nestjs/swagger"
import type { Response } from "express"

import { PagedResult } from "@/src/common/response/Result.js"

import { CurrentUser } from "../auth/current-user.decorator.js"
import { Roles } from "../roles/role.decorator.js"
import { RoleEnum } from "../roles/role.enum.js"
import type { UserPayload } from "../shared/services/user-context.service.js"
import { CreateMenuCommand } from "./commands/create-menu.command.js"
import type { UpdateMenuCommand } from "./commands/update-menu.command.js"
import { MenuDto } from "./dtos/menu.dto.js"
import { Menu } from "./entities/menu.entity.js"
import { MenusService } from "./menus.service.js"
import { MenuQuery } from "./queries/menu.query.js"

@Controller("menus")
@ApiTags("Menus")
@ApiBearerAuth()
@Roles(RoleEnum.Admin)
export class MenusController {
  constructor(private readonly menusService: MenusService) {}

  @Get("user")
  @Roles()
  @ApiOperation({ summary: "Get menus for current user" })
  @ApiResponse({
    status: 200,
    description: "Return menus for current user",
    type: [MenuDto],
  })
  async getUserMenus(@CurrentUser() user: UserPayload): Promise<MenuDto[]> {
    const menus = await this.menusService.getUserMenus(user.roles)
    return menus.map((menu) => Menu.mapToDto(menu))
  }

  @Get()
  @ApiOperation({ summary: "Get all menus" })
  @ApiResponse({
    status: 200,
    description: "Return all menus",
    type: PagedResult<MenuDto>,
  })
  async getAllMenus(@Query() query: MenuQuery): Promise<PagedResult<MenuDto>> {
    const [menus, totalCount] = await this.menusService.findMenus(query)

    return new PagedResult<MenuDto>(
      menus.map((menu) => Menu.mapToDto(menu)),
      totalCount,
    )
  }

  @Get(":id")
  @ApiOperation({ summary: "Get a menu for administration" })
  @ApiResponse({ status: 200, type: MenuDto })
  async getMenu(@Param("id", ParseIntPipe) id: number): Promise<MenuDto> {
    const menu = await this.menusService.findOne(id)
    if (!menu) throw new NotFoundException(`Menu with ID ${id} not found`)
    return Menu.mapToDto(menu)
  }

  @Post()
  @ApiOperation({ summary: "Create a new menu" })
  @ApiResponse({
    status: 201,
    description: "Menu created successfully",
  })
  async createMenu(@Body() menuToAdd: CreateMenuCommand, @Res() res: Response): Promise<void> {
    const menu = await this.menusService.insert(menuToAdd)
    res.status(HttpStatus.CREATED).location(`/api/menus/${menu.id}`).send()
  }

  @Put(":id")
  @ApiOperation({ summary: "Update a menu" })
  @ApiResponse({
    status: 200,
    description: "Menu updated successfully",
    type: MenuDto,
  })
  async updateMenu(
    @Param("id", ParseIntPipe) id: number,
    @Body() menuToUpdate: UpdateMenuCommand,
    @Res() res: Response,
  ): Promise<void> {
    const menu = await this.menusService.update(id, menuToUpdate)
    const menuDto = Menu.mapToDto(menu)
    res.status(200).json(menuDto)
  }

  @Delete(":id")
  @ApiOperation({ summary: "Delete a menu" })
  @ApiResponse({
    status: 204,
    description: "Menu deleted successfully",
  })
  async deleteMenu(@Param("id", ParseIntPipe) id: number, @Res() res: Response): Promise<void> {
    await this.menusService.delete(id)
    res.status(204).send()
  }
}
