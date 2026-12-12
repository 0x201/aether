import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm"
import type { Relation } from "typeorm"

import { Author } from "../../authors/entities/author.entity.js"
import { Book } from "./book.entity.js"

@Entity("book_author", { schema: "bookstore" })
@Index("book_author_book_id_author_id_idx", ["bookId", "authorId"], {
  unique: true,
})
@Index("book_author_author_id_book_id_idx", ["authorId", "bookId"])
export class BookAuthor {
  @PrimaryGeneratedColumn({
    name: "id",
    primaryKeyConstraintName: "book_author_pk",
  })
  id: number

  @Column({ name: "book_id" })
  bookId: number

  @Column({ name: "author_id" })
  authorId: number

  @ManyToOne(() => Book, (book) => book.bookAuthors, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "book_id", foreignKeyConstraintName: "book_author_book_id_fk" })
  book: Relation<Book>

  @ManyToOne(() => Author, (author) => author.bookAuthors, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "author_id", foreignKeyConstraintName: "book_author_author_id_fk" })
  author: Relation<Author>
}
