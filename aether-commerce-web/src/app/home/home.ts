import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
} from "@angular/core"
import { takeUntilDestroyed } from "@angular/core/rxjs-interop"
import { MatButtonModule } from "@angular/material/button"
import { MatCardModule } from "@angular/material/card"
import { MatIconModule } from "@angular/material/icon"
import { MatProgressSpinnerModule } from "@angular/material/progress-spinner"
import { MatSnackBarModule } from "@angular/material/snack-bar"
import { RouterModule, Router } from "@angular/router"

import { BookCard } from "../books/book-card/book-card"
import { BooksService } from "../services/books.service"
import { UsersService } from "../services/users.service"

@Component({
  selector: "app-home",
  templateUrl: "./home.html",
  styleUrl: "./home.scss",
  standalone: true,
  imports: [
    RouterModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatSnackBarModule,
    MatProgressSpinnerModule,
    BookCard,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home implements OnInit {
  booksService = inject(BooksService)
  router = inject(Router)
  readonly userService = inject(UsersService)
  readonly isAdmin = computed(() => this.userService.getCurrentUserRoles().includes("admin"))
  private readonly destroyRef = inject(DestroyRef)

  ngOnInit(): void {
    this.loadRandomBooks()
  }

  loadRandomBooks(): void {
    this.booksService
      .getBooks(0, 6)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {},
      })
  }

  viewBookDetails(bookId: number): void {
    this.router.navigate(["/books", bookId])
  }
}
