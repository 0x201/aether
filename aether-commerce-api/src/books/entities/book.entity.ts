import { Column, Entity, Index, OneToMany, PrimaryGeneratedColumn } from "typeorm"

import { BaseAuditableEntity } from "../../common/BaseAuditableEntity.entity.js"
import { BookAuthor } from "./book-author.entity.js"

@Entity("books", { schema: "bookstore" })
@Index("books_title_id_idx", ["title", "id"], { unique: true })
@Index("books_isbn_idx", ["isbn"], { unique: true })
export class Book extends BaseAuditableEntity {
  @PrimaryGeneratedColumn({ name: "id", primaryKeyConstraintName: "books_pk" })
  id: number

  @Column({ name: "title", length: 512 })
  title: string

  @Column({ name: "price", type: "decimal", precision: 18, scale: 2 })
  price: string

  @Column({ name: "isbn", length: 16 })
  isbn: string

  @Column({
    name: "description",
    type: "varchar",
    length: 2048,
    nullable: true,
  })
  description: string | null

  @Column({ name: "publish_date", type: "date", nullable: true })
  publishDate: string | null

  @Column({ name: "is_active", default: true })
  isActive: boolean

  @OneToMany(() => BookAuthor, (bookAuthor) => bookAuthor.book)
  bookAuthors: BookAuthor[]
}
