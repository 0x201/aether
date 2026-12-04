import { Module } from "@nestjs/common"
import { TypeOrmModule } from "@nestjs/typeorm"

import { SharedModule } from "@/src/shared/shared.module.js"

import { Role } from "./entities/role.entity.js"
import { RolesController } from "./roles.controller.js"
import { RolesService } from "./roles.service.js"

@Module({
  imports: [TypeOrmModule.forFeature([Role]), SharedModule],
  providers: [RolesService],
  exports: [RolesService],
  controllers: [RolesController],
})
export class RolesModule {}
