import { Menu } from "../models/menu.model"

export function buildMenuTree(menus: Menu[]): Menu[] {
  const nodes = new Map(
    menus
      .filter((menu) => menu.isActive)
      .map((menu) => [menu.id, { ...menu, children: [] as Menu[] }]),
  )
  const roots: Menu[] = []
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined
    if (parent) parent.children.push(node)
    else roots.push(node)
  }

  const sort = (items: Menu[]) => {
    items.sort((a, b) => a.order - b.order || a.id - b.id)
    items.forEach((item) => sort(item.children ?? []))
  }

  sort(roots)
  return roots
}
