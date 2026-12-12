import { Author } from "./author.model"

export interface Book {
  id: number
  isbn: string
  title: string
  price: string
  description: string | null
  publishDate: string | null
  isActive: boolean
  authors: Author[]
}
