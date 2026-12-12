import { HttpClient } from "@angular/common/http"
import { Injectable, inject } from "@angular/core"
import { map, Observable } from "rxjs"

import { Author, AuthorDto } from "../models/author.model"
import { PagedResult } from "../models/paged-result.model"

@Injectable({
  providedIn: "root",
})
export class AuthorsService {
  private http = inject(HttpClient)
  private baseUrl = "/api/authors"

  getAuthors(page = 0, pageSize = 20, filter = ""): Observable<PagedResult<Author>> {
    return this.http.get<PagedResult<Author>>(this.baseUrl, {
      params: {
        page: page + 1,
        pageSize,
        filter,
      },
    })
  }

  getAuthor(id: number): Observable<Author> {
    return this.http
      .get<{ data: Author }>(`${this.baseUrl}/${id}`)
      .pipe(map((result) => result.data))
  }

  createAuthor(author: AuthorDto): Observable<Author> {
    return this.http.post<Author>(this.baseUrl, author)
  }

  updateAuthor(id: number, author: AuthorDto): Observable<Author> {
    return this.http.patch<Author>(`${this.baseUrl}/${id}`, author)
  }

  deleteAuthor(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`)
  }
}
