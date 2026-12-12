import { Global, Module } from "@nestjs/common"
import { ConfigModule, ConfigService } from "@nestjs/config"
import { TypeOrmModule, TypeOrmModuleOptions } from "@nestjs/typeorm"

import { AppConfig, DatabaseConfig } from "@/src/config/config.interface.js"
import { Menu } from "@/src/menus/entities/menu.entity.js"
import { RoleMenu } from "@/src/menus/entities/role-menu.entity.js"
import { Role } from "@/src/roles/entities/role.entity.js"
import { SharedModule } from "@/src/shared/shared.module.js"

import { Author } from "../authors/entities/author.entity.js"
import { BookAuthor } from "../books/entities/book-author.entity.js"
import { Book } from "../books/entities/book.entity.js"

@Global()
@Module({
  imports: [
    SharedModule,
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService<AppConfig, true>) => {
        const config: TypeOrmModuleOptions = {
          ...configService.getOrThrow<DatabaseConfig>("database"),
          entities: [Author, Book, BookAuthor, Role, Menu, RoleMenu],
        }
        return config
      },
      name: "",
    }),
  ],
})
export class DatabaseModule {}
