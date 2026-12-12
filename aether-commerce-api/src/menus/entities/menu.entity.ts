import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from "typeorm"

import { BaseAuditableEntity } from "../../common/BaseAuditableEntity.entity.js"
import { MenuDto } from "../dtos/menu.dto.js"
import { RoleMenu } from "./role-menu.entity.js"

@Entity("menus", { schema: "bookstore" })
@Index("menus_parent_id_idx", ["parentId"])
@Check("menus_parent_id_check", `"parent_id" IS NULL OR ("parent_id" > 0 AND "parent_id" <> "id")`)
export class Menu extends BaseAuditableEntity {
  @PrimaryGeneratedColumn({ name: "id", primaryKeyConstraintName: "menus_pk" })
  id: number

  @Column({ name: "name", length: 100 })
  name: string

  @Column({ name: "title", length: 100 })
  title: string

  @Column({ name: "icon", type: "varchar", nullable: true })
  icon: string | null

  @Column({ name: "route", type: "varchar", nullable: true })
  route: string | null

  @Column({ name: "order" })
  order: number

  @Column({ name: "parent_id", type: "integer", nullable: true })
  parentId: number | null

  @ManyToOne(() => Menu, (menu) => menu.children, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "parent_id", foreignKeyConstraintName: "menus_parent_id_fk" })
  parent: Relation<Menu> | null

  @OneToMany(() => Menu, (menu) => menu.parent)
  children: Relation<Menu[]>

  @Column({ name: "is_active", default: true })
  isActive: boolean

  @OneToMany(() => RoleMenu, (roleMenu) => roleMenu.menu)
  roleMenus: RoleMenu[]

  static mapToDto(menu: Menu): MenuDto {
    return {
      id: menu.id,
      name: menu.name,
      title: menu.title,
      icon: menu.icon,
      route: menu.route,
      order: menu.order,
      parentId: menu.parentId,
      isActive: menu.isActive,
      roles: menu.roleMenus.map((roleMenu) => ({
        id: roleMenu.role.id,
        name: roleMenu.role.name,
      })),
    }
  }
}
