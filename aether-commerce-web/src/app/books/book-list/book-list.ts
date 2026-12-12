import {
  Component,
  OnInit,
  ChangeDetectionStrategy,
  DestroyRef,
  inject,
  signal,
} from "@angular/core"
import { takeUntilDestroyed } from "@angular/core/rxjs-interop"
import { FormControl, ReactiveFormsModule } from "@angular/forms"
import { MatButtonModule } from "@angular/material/button"
import { MatCardModule } from "@angular/material/card"
import { MatFormFieldModule } from "@angular/material/form-field"
import { MatIconModule } from "@angular/material/icon"
import { MatInputModule } from "@angular/material/input"
import { MatPaginatorModule, PageEvent } from "@angular/material/paginator"
import { MatProgressSpinnerModule } from "@angular/material/progress-spinner"
import { MatSnackBarModule } from "@angular/material/snack-bar"
import { Router, RouterModule } from "@angular/router"
import { Subscription } from "rxjs"

import { BooksService } from "../../services/books.service"
import { BookCard } from "../book-card/book-card"

@Component({
  selector: "app-book-list",
  templateUrl: "./book-list.html",
  styleUrl: "./book-list.scss",
  standalone: true,
  imports: [
    RouterModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatFormFieldModule,
    MatInputModule,
    MatPaginatorModule,
    ReactiveFormsModule,
    BookCard,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookList implements OnInit {
  booksService = inject(BooksService)
  router = inject(Router)
  readonly search = new FormControl("", { nonNullable: true })
  readonly pageIndex = signal(0)
  readonly pageSize = signal(12)
  private readonly destoryRef = inject(DestroyRef)
  private request?: Subscription

  ngOnInit(): void {
    this.loadBooks()
  }

  loadBooks(): void {
    this.request?.unsubscribe()
    this.request = this.booksService
      .getBooks(this.pageIndex(), this.pageSize(), this.search.value.trim())
      .pipe(takeUntilDestroyed(this.destoryRef))
      .subscribe({
        error: () => {},
      })
  }

  searchBooks(event: Event): void {
    event.preventDefault()
    this.pageIndex.set(0)
    this.loadBooks()
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex)
    this.pageSize.set(event.pageSize)
    this.loadBooks()
  }

  viewDetails(bookId: number): void {
    this.router.navigate(["/books", bookId])
  }
}
