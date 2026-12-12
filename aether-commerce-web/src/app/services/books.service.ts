import { HttpClient } from "@angular/common/http"
import { inject, Injectable, signal, WritableSignal } from "@angular/core"
import { catchError, map, Observable, tap, throwError } from "rxjs"

import { ApiState } from "../models/api-state"
import { Book } from "../models/book.model"
import { PagedResult } from "../models/paged-result.model"
import { getApiErrorMessage } from "./api-error"

@Injectable({
  providedIn: "root",
})
export class BooksService {
  private baseUrl = "/api/books"

  private booksState: WritableSignal<ApiState<Book[]>> = signal<ApiState<Book[]>>({
    data: [],
    loading: false,
    error: null,
    timestamp: 0,
  })

  public booksState$ = this.booksState.asReadonly()
  readonly totalCount = signal(0)
  private lastQuery = { page: 0, pageSize: 10, filter: "" }

  private bookDetailState: WritableSignal<ApiState<Book>> = signal<ApiState<Book>>({
    data: null,
    loading: false,
    error: null,
    timestamp: 0,
  })

  public bookDetailState$ = this.bookDetailState.asReadonly()

  private http: HttpClient = inject(HttpClient)

  constructor() {}

  getBooks(page: number = 0, pageSize: number = 10, filter = ""): Observable<PagedResult<Book>> {
    this.lastQuery = { page, pageSize, filter }
    this.updateBooksState({ loading: true, error: null })

    const params = {
      page: page + 1,
      pageSize: pageSize,
      ...(filter.trim() ? { filter } : {}),
    }

    return this.http.get<PagedResult<Book>>(this.baseUrl, { params }).pipe(
      tap((res) => {
        this.totalCount.set(res.totalCount)
        this.updateBooksState({
          data: res.data,
          loading: false,
          timestamp: Date.now(),
        })
      }),
      catchError((error) => {
        const errMsg = getApiErrorMessage(error)
        this.updateBooksState({ loading: false, error: errMsg })
        return throwError(() => new Error(errMsg))
      }),
    )
  }

  getBook(id: number): Observable<Book> {
    this.updateBookDetailState({ loading: true, error: null })

    return this.http.get<{ data: Book }>(`${this.baseUrl}/${id}`).pipe(
      map((result) => result.data),
      tap((book) => {
        this.updateBookDetailState({
          data: book,
          loading: false,
          timestamp: Date.now(),
        })
      }),
      catchError((error) => {
        const errMsg = getApiErrorMessage(error)
        this.updateBookDetailState({ loading: false, error: errMsg })
        return throwError(() => new Error(errMsg))
      }),
    )
  }

  createBook(book: Book): Observable<void> {
    return this.http
      .post<void>(this.baseUrl, book)
      .pipe(catchError((error) => throwError(() => new Error(getApiErrorMessage(error)))))
  }

  updateBook(id: number, book: Book): Observable<void> {
    return this.http
      .put<void>(`${this.baseUrl}/${id}`, book)
      .pipe(catchError((error) => throwError(() => new Error(getApiErrorMessage(error)))))
  }

  deleteBook(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.baseUrl}/${id}`)
      .pipe(catchError((error) => throwError(() => new Error(getApiErrorMessage(error)))))
  }

  private updateBooksState(newState: Partial<ApiState<Book[]>>): void {
    this.booksState.update((current) => ({
      ...current,
      ...newState,
    }))
  }

  private updateBookDetailState(newState: Partial<ApiState<Book>>): void {
    this.bookDetailState.update((current) => ({
      ...current,
      ...newState,
    }))
  }

  public refreshBooks(): void {
    const { page, pageSize, filter } = this.lastQuery
    this.getBooks(page, pageSize, filter).subscribe({
      error: () => {},
    })
  }
}
