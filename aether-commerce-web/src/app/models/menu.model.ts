import { Role } from "./role.model"

export interface Menu {
  id: number
  name: string
  title: string
  icon: string | null
  route: string | null
  order: number
  parentId: number | null
  isActive: boolean
  roles: Role[]
  children?: Menu[]
}

export interface CreateOrUpdateMenuCommand {
  name: string
  title: string
  icon: string | null
  route: string | null
  order: number
  parentId: number | null
  roles: Role[]
}
