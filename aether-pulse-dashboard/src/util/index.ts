export interface TableSort {
  field: string
  order: "ascend" | "descend"
}

export function buildSorter<T>(sorters: TableSort[]): string {
  const parts: string[] = []

  for (const order of ["descend", "ascend"] as const) {
    const fields = sorters.filter((sorter) => sorter.order === order).map((sorter) => sorter.field)
    if (fields.length) parts.push(`${fields.join(", ")} ${order === "ascend" ? "asc" : "desc"}`)
  }

  return parts.join(", ")
}
