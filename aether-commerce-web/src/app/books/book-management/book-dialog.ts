import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from "@angular/core"
import { takeUntilDestroyed } from "@angular/core/rxjs-interop"
import {
  FormBuilder,
  FormControl,
  FormGroup,
  Validators,
  ReactiveFormsModule,
} from "@angular/forms"
import { MatButtonModule } from "@angular/material/button"
import { MatNativeDateModule } from "@angular/material/core"
import { MatDatepickerModule } from "@angular/material/datepicker"
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from "@angular/material/dialog"
import { MatFormFieldModule } from "@angular/material/form-field"
import { MatIconModule } from "@angular/material/icon"
import { MatInputModule } from "@angular/material/input"
import { MatSelectModule } from "@angular/material/select"
import { debounceTime, tap } from "rxjs"

import { getApiErrorMessage } from "@/app/services/api-error"
import { AuthorsService } from "@/app/services/authors.service"

import { Author } from "../../models/author.model"
import { Book } from "../../models/book.model"

export interface BookFormDialogData {
  book: Book | null
}

@Component({
  selector: "app-book-dialog",
  templateUrl: "./book-dialog.html",
  styleUrl: "./book-dialog.scss",
  standalone: true,
  imports: [
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatDatepickerModule,
    MatNativeDateModule,
    ReactiveFormsModule,
    MatSelectModule,
    MatIconModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookDialogComponent implements OnInit {
  bookForm: FormGroup
  authorSearch = new FormControl("", { nonNullable: true })
  allAuthors: Author[] = []
  authorMatches: Author[] = []
  authorPage = 0
  authorTotalCount = 0
  authorLoading = false
  authorError: string | null = null
  readonly authorPageSize = 20
  private fb: FormBuilder = inject(FormBuilder)
  private authorsService = inject(AuthorsService)
  private destroyRef = inject(DestroyRef)
  private changeDetectorRef = inject(ChangeDetectorRef)
  private authorRequestVersion = 0
  public data: BookFormDialogData = inject(MAT_DIALOG_DATA)

  constructor(public dialogRef: MatDialogRef<BookDialogComponent>) {
    this.bookForm = this.fb.group({
      title: ["", Validators.required],
      isbn: ["", Validators.required],
      price: [
        "0.00",
        [
          Validators.required,
          Validators.min(0.01),
          Validators.pattern(/^(0|[1-9]\d{0,15})(\.\d{1,2})?$/),
        ],
      ],
      publishDate: this.fb.control<Date | null>(null),
      description: [""],
      isActive: [true],
      authors: [[], Validators.required],
    })
  }

  ngOnInit(): void {
    if (this.data.book) {
      const book = this.data.book
      this.bookForm.patchValue({
        title: book.title,
        isbn: book.isbn,
        price: book.price,
        publishDate: book.publishDate === null ? null : new Date(`${book.publishDate}T00:00:00`),
        description: book.description,
        isActive: this.data.book.isActive !== undefined ? this.data.book.isActive : true,
        authors: this.data.book.authors,
      })
    }

    this.authorRequestVersion += 1
    this.loadAuthors("", this.authorRequestVersion)
    this.authorSearch.valueChanges
      .pipe(
        tap(() => {
          this.authorRequestVersion += 1
          this.authorMatches = []
          this.authorPage = 0
          this.authorTotalCount = 0
          this.authorLoading = true
          this.authorError = null
          this.syncAuthorOptions()
          this.changeDetectorRef.markForCheck()
        }),
        debounceTime(250),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((filter) => this.loadAuthors(filter, this.authorRequestVersion))
  }

  get hasMoreAuthors(): boolean {
    return this.authorMatches.length < this.authorTotalCount
  }

  loadMoreAuthors(): void {
    if (this.authorLoading || !this.hasMoreAuthors) {
      return
    }

    const requestVersion = this.authorRequestVersion
    const page = this.authorPage
    this.authorLoading = true
    this.authorError = null
    this.changeDetectorRef.markForCheck()

    this.authorsService
      .getAuthors(page, this.authorPageSize, this.authorSearch.value)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (requestVersion !== this.authorRequestVersion) {
            return
          }

          this.authorMatches = [...this.authorMatches, ...result.data]
          this.authorTotalCount = result.totalCount
          this.authorPage = page + 1
          this.authorLoading = false
          this.syncAuthorOptions()
          this.changeDetectorRef.markForCheck()
        },
        error: (error: unknown) => {
          if (requestVersion !== this.authorRequestVersion) {
            return
          }
          this.authorError = getApiErrorMessage(error)
          this.authorLoading = false
          this.changeDetectorRef.markForCheck()
        },
      })
  }

  retryAuthorSearch(): void {
    this.authorSearch.setValue(this.authorSearch.value)
  }

  onSave(): void {
    if (this.bookForm.valid) {
      const selectedDate: Date | null = this.bookForm.get("publishDate")?.value
      const publishDate =
        selectedDate === null
          ? null
          : [
              String(selectedDate.getFullYear()).padStart(4, "0"),
              String(selectedDate.getMonth() + 1).padStart(2, "0"),
              String(selectedDate.getDate()).padStart(2, "0"),
            ].join("-")
      this.dialogRef.close({
        ...this.bookForm.value,
        description:
          this.bookForm.value.description === "" ? null : this.bookForm.value.description,
        publishDate,
      })
    }
  }

  compareAuthors(author1: Author, author2: Author): boolean {
    return author1 && author2 && author1.id === author2.id
  }

  private loadAuthors(filter: string, requestVersion: number): void {
    this.authorPage = 0
    this.authorTotalCount = 0
    this.authorMatches = []
    this.authorLoading = true
    this.authorError = null
    this.syncAuthorOptions()
    this.changeDetectorRef.markForCheck()

    this.authorsService
      .getAuthors(0, this.authorPageSize, filter)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (requestVersion !== this.authorRequestVersion) {
            return
          }

          this.authorMatches = [...result.data]
          this.authorTotalCount = result.totalCount
          this.authorPage = 1
          this.authorLoading = false
          this.syncAuthorOptions()
          this.changeDetectorRef.markForCheck()
        },
        error: (error: unknown) => {
          if (requestVersion !== this.authorRequestVersion) {
            return
          }

          this.authorError = getApiErrorMessage(error)
          this.authorLoading = false
          this.changeDetectorRef.markForCheck()
        },
      })
  }

  private syncAuthorOptions(): void {
    const selectedAuthors = this.bookForm.get("authors")?.value as Author[] | null
    const options = new Map<number, Author>()

    selectedAuthors?.forEach((author) => options.set(author.id, author))
    this.authorMatches.forEach((author) => options.set(author.id, author))
    this.allAuthors = Array.from(options.values())
  }
}
