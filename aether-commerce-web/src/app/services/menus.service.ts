import { HttpClient, HttpParams } from "@angular/common/http"
import { inject, Injectable, signal, WritableSignal } from "@angular/core"
import { catchError, Observable, tap, throwError } from "rxjs"

import { ApiState } from "../models/api-state"
import { CreateOrUpdateMenuCommand, Menu } from "../models/menu.model"
import { PagedResult } from "../models/paged-result.model"
import { getApiErrorMessage } from "./api-error"

@Injectable({
  providedIn: "root",
})
export class MenusService {
  private baseUrl = "/api/menus"
  readonly navigationRevision = signal(0)
  readonly totalCount = signal(0)

  private menusState: WritableSignal<ApiState<Menu[]>> = signal<ApiState<Menu[]>>({
    data: [],
    loading: false,
    error: null,
    timestamp: 0,
  })

  public menusState$ = this.menusState.asReadonly()

  private menuDetailState: WritableSignal<ApiState<Menu>> = signal<ApiState<Menu>>({
    data: null,
    loading: false,
    error: null,
    timestamp: 0,
  })

  private http: HttpClient = inject(HttpClient)

  public menuDetailState$ = this.menuDetailState.asReadonly()

  constructor() {}

  getMenus(page: number = 0, pageSize: number = 10): Observable<PagedResult<Menu>> {
    this.updateMenusState({ loading: true, error: null })
    const params = new HttpParams()
      .set("page", (page + 1).toString())
      .set("pageSize", pageSize.toString())

    return this.http.get<PagedResult<Menu>>(this.baseUrl, { params }).pipe(
      tap((res) => {
        this.totalCount.set(res.totalCount)
        this.updateMenusState({
          data: res.data,
          loading: false,
          timestamp: Date.now(),
        })
      }),
      catchError((error) => {
        const errMsg = getApiErrorMessage(error)
        this.updateMenusState({ loading: false, error: errMsg })
        return throwError(() => new Error(errMsg))
      }),
    )
  }

  getMenu(id: number): Observable<Menu> {
    this.updateMenuDetailState({ loading: true, error: null })
    return this.http.get<Menu>(`${this.baseUrl}/${id}`).pipe(
      tap((menu) => {
        this.updateMenuDetailState({
          data: menu,
          loading: false,
          timestamp: Date.now(),
        })
      }),
      catchError((error) => {
        const errMsg = getApiErrorMessage(error)
        this.updateMenuDetailState({ loading: false, error: errMsg })
        return throwError(() => new Error(errMsg))
      }),
    )
  }

  createMenu(menu: CreateOrUpdateMenuCommand): Observable<void> {
    return this.http.post<void>(this.baseUrl, menu).pipe(
      tap(() => {
        this.refreshMenus()
      }),
      catchError((error) => throwError(() => new Error(getApiErrorMessage(error)))),
    )
  }

  getUserMenus(): Observable<Menu[]> {
    return this.http.get<Menu[]>(`${this.baseUrl}/user`)
  }

  updateMenu(id: number, menu: Partial<Menu>): Observable<Menu> {
    return this.http.put<Menu>(`${this.baseUrl}/${id}`, menu).pipe(
      tap(() => {
        this.refreshMenus()
      }),
      catchError((error) => throwError(() => new Error(getApiErrorMessage(error)))),
    )
  }

  deleteMenu(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`).pipe(
      tap(() => {
        this.refreshMenus()
      }),
      catchError((error) => throwError(() => new Error(getApiErrorMessage(error)))),
    )
  }

  private updateMenusState(newState: Partial<ApiState<Menu[]>>): void {
    this.menusState.update((current) => ({
      ...current,
      ...newState,
    }))
  }

  private updateMenuDetailState(newState: Partial<ApiState<Menu>>): void {
    this.menuDetailState.update((current) => ({
      ...current,
      ...newState,
    }))
  }

  private refreshMenus(): void {
    this.navigationRevision.update((revision) => revision + 1)
  }
}
