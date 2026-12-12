import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm"
import type { Relation } from "typeorm"

import { Role } from "../../roles/entities/role.entity.js"
import { Menu } from "./menu.entity.js"

@Entity("role_menu", { schema: "bookstore" })
@Index("role_menu_role_id_role_id_idx", ["menuId", "roleId"], { unique: true })
@Index("role_menu_role_id_menu_id_idx", ["roleId", "menuId"])
export class RoleMenu {
  @PrimaryGeneratedColumn({
    name: "id",
    primaryKeyConstraintName: "role_menu_pk",
  })
  id: number

  @Column({ name: "menu_id" })
  menuId: number

  @Column({ name: "role_id" })
  roleId: number

  @Column({ name: "assigned_at", type: "timestamptz" })
  assignedAt: Date

  @Column({ name: "assigned_by", type: "varchar", length: 100, nullable: true })
  assignedBy: string | null

  @ManyToOne(() => Role, (role) => role.roleMenus, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "role_id", foreignKeyConstraintName: "role_menu_role_id_fk" })
  role: Relation<Role>

  @ManyToOne(() => Menu, (menu) => menu.roleMenus, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "menu_id", foreignKeyConstraintName: "role_menu_menu_id_fk" })
  menu: Relation<Menu>
}
