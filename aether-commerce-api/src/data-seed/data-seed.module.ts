import { Module } from "@nestjs/common"
import { TypeOrmModule } from "@nestjs/typeorm"

import { AuthorsService } from "../authors/authors.service.js"
import { Author } from "../authors/entities/author.entity.js"
import { BooksService } from "../books/books.service.js"
import { BookAuthor } from "../books/entities/book-author.entity.js"
import { Book } from "../books/entities/book.entity.js"
import { loadDatabaseConfig } from "../config/configuration.js"
import { Menu } from "../menus/entities/menu.entity.js"
import { RoleMenu } from "../menus/entities/role-menu.entity.js"
import { MenusService } from "../menus/menus.service.js"
import { Role } from "../roles/entities/role.entity.js"
import { RolesService } from "../roles/roles.service.js"
import { DateTimeService } from "../shared/services/datetime.service.js"
import { UserContextService } from "../shared/services/user-context.service.js"
import { DataSeedService } from "./data-seed.service.js"

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        ...loadDatabaseConfig(),
        synchronize: false,
        entities: [Author, Book, BookAuthor, Role, Menu, RoleMenu],
      }),
    }),
    TypeOrmModule.forFeature([Author, Book, Role, Menu]),
  ],
  providers: [
    DataSeedService,
    AuthorsService,
    BooksService,
    RolesService,
    MenusService,
    DateTimeService,
    {
      provide: UserContextService,
      useValue: { getUsername: () => "data-seed" },
    },
  ],
  exports: [DataSeedService],
})
export class DataSeedModule {}
