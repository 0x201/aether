import { HttpClient } from "@angular/common/http"
import {
  DestroyRef,
  effect,
  inject,
  Injectable,
  Signal,
  signal,
  untracked,
  WritableSignal,
} from "@angular/core"
import { KEYCLOAK_EVENT_SIGNAL, KeycloakEventType } from "keycloak-angular"
import Keycloak, { KeycloakTokenParsed } from "keycloak-js"
import { catchError, Observable, retry, Subscription, tap, throwError } from "rxjs"

import { ApiState } from "../models/api-state"
import { Menu } from "../models/menu.model"
import { PagedResult } from "../models/paged-result.model"
import { User } from "../models/user.model"
import { getApiErrorMessage } from "./api-error"
import { getTokenRoles } from "./auth/token-roles"
import { ConfigService } from "./config.service"
import { MenusService } from "./menus.service"

interface CurrentIdentity extends KeycloakTokenParsed {
  preferred_username?: string
  name?: string
  email?: string
}

@Injectable({
  providedIn: "root",
})
export class UsersService {
  private baseUrl = "/api/users"
  private http: HttpClient = inject(HttpClient)
  private keycloakService = inject(Keycloak)
  private menusService = inject(MenusService)
  private config = inject(ConfigService)
  private keycloakEvents = inject(KEYCLOAK_EVENT_SIGNAL)
  private menuRequest?: Subscription

  private currentUserSignal = signal<CurrentIdentity | null>(this.parseAccessToken())
  public currentUser$ = this.currentUserSignal.asReadonly()

  private userMenusSignal = signal<Menu[]>([])
  public userMenus$ = this.userMenusSignal.asReadonly()
  readonly menusLoading = signal(false)
  readonly menusError = signal<string | null>(null)

  private usersState: WritableSignal<ApiState<User[]>> = signal<ApiState<User[]>>({
    data: [],
    loading: false,
    error: null,
    timestamp: 0,
  })

  public usersState$ = this.usersState.asReadonly()

  private userDetailState: WritableSignal<ApiState<User>> = signal<ApiState<User>>({
    data: null,
    loading: false,
    error: null,
    timestamp: 0,
  })

  public userDetailState$ = this.userDetailState.asReadonly()

  constructor() {
    effect(() => {
      const event = this.keycloakEvents()
      untracked(() => {
        if (
          [
            KeycloakEventType.AuthLogout,
            KeycloakEventType.AuthError,
            KeycloakEventType.AuthRefreshError,
            KeycloakEventType.TokenExpired,
          ].includes(event.type)
        ) {
          this.clearSession()
        } else if (
          [
            KeycloakEventType.Ready,
            KeycloakEventType.AuthSuccess,
            KeycloakEventType.AuthRefreshSuccess,
          ].includes(event.type)
        ) {
          this.loadUserMenus()
        }
      })
    })

    let previousRevision = this.menusService.navigationRevision()
    effect(() => {
      const revision = this.menusService.navigationRevision()
      if (revision !== previousRevision) {
        previousRevision = revision
        untracked(() => {
          if (this.currentUserSignal()) this.loadUserMenus()
        })
      }
    })

    inject(DestroyRef).onDestroy(() => this.menuRequest?.unsubscribe())
  }

  parseAccessToken(): CurrentIdentity | null {
    const token = this.keycloakService.tokenParsed
    if (this.keycloakService.authenticated && token && !this.keycloakService.isTokenExpired()) {
      return {
        ...token,
        preferred_username:
          typeof token["preferred_username"] === "string" ? token["preferred_username"] : undefined,
        name: typeof token["name"] === "string" ? token["name"] : undefined,
        email: typeof token["email"] === "string" ? token["email"] : undefined,
      }
    }
    return null
  }

  getCurrentUserId(): string | null {
    const token = this.parseAccessToken()
    return token ? token.sub || null : null
  }

  getCurrentUsername(): string | null {
    const token = this.parseAccessToken()
    return token ? token.preferred_username || null : null
  }

  loadUserMenus(): Signal<Menu[]> {
    this.clearSession()
    const token = this.parseAccessToken()
    this.currentUserSignal.set(token)
    if (token?.sub) {
      this.menusLoading.set(true)
      this.menuRequest = this.menusService.getUserMenus().subscribe({
        next: (result) => {
          this.userMenusSignal.set(result)
          this.menusLoading.set(false)
        },
        error: (error) => {
          this.menusError.set(getApiErrorMessage(error))
          this.menusLoading.set(false)
          this.userMenusSignal.set([])
        },
      })
    }

    return this.userMenusSignal.asReadonly()
  }

  clearSession(): void {
    this.menuRequest?.unsubscribe()
    this.currentUserSignal.set(null)
    this.userMenusSignal.set([])
    this.menusLoading.set(false)
    this.menusError.set(null)
  }

  getCurrentUserRoles(): string[] {
    return getTokenRoles(
      this.currentUserSignal() ?? undefined,
      this.config.getAuthorizationClientId(),
    )
  }

  getUsers(page: number = 0, pageSize: number = 10): Observable<PagedResult<User>> {
    this.updateUsersState({ loading: true, error: null })

    const params = {
      page: page,
      pageSize: pageSize,
    }

    return this.http.get<PagedResult<User>>(this.baseUrl, { params }).pipe(
      tap((res) => {
        this.updateUsersState({
          data: res.data,
          loading: false,
          timestamp: Date.now(),
        })
      }),
      catchError((error) => {
        const errMsg = getApiErrorMessage(error)
        this.updateUsersState({ loading: false, error: errMsg })
        return throwError(() => new Error(errMsg))
      }),
      retry(2),
    )
  }

  getUser(id: number): Observable<User> {
    this.updateUserDetailState({ loading: true, error: null })

    return this.http.get<User>(`${this.baseUrl}/${id}`).pipe(
      tap((user) => {
        this.updateUserDetailState({
          data: user,
          loading: false,
          timestamp: Date.now(),
        })
      }),
      catchError((error) => {
        const errMsg = getApiErrorMessage(error)
        this.updateUserDetailState({ loading: false, error: errMsg })
        return throwError(() => new Error(errMsg))
      }),
      retry(2),
    )
  }

  createUser(user: User): Observable<User> {
    return this.http.post<User>(this.baseUrl, user).pipe(
      tap(() => {
        this.refreshUsers()
      }),
      catchError((error) => throwError(() => new Error(getApiErrorMessage(error)))),
    )
  }

  updateUser(id: number, user: User): Observable<User> {
    return this.http.put<User>(`${this.baseUrl}/${id}`, user).pipe(
      tap(() => {
        this.refreshUsers()
      }),
      catchError((error) => throwError(() => new Error(getApiErrorMessage(error)))),
    )
  }

  deleteUser(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`).pipe(
      tap(() => {
        this.refreshUsers()
      }),
      catchError((error) => throwError(() => new Error(getApiErrorMessage(error)))),
    )
  }

  updateUserStatus(id: number, isActive: boolean): Observable<User> {
    const body = { isActive }
    return this.http.patch<User>(`${this.baseUrl}/${id}/status`, body).pipe(
      tap(() => {
        this.refreshUsers()
      }),
      catchError((error) => throwError(() => new Error(getApiErrorMessage(error)))),
    )
  }

  private updateUsersState(newState: Partial<ApiState<User[]>>): void {
    this.usersState.update((current) => ({
      ...current,
      ...newState,
    }))
  }

  private updateUserDetailState(newState: Partial<ApiState<User>>): void {
    this.userDetailState.update((current) => ({
      ...current,
      ...newState,
    }))
  }

  private refreshUsers(): void {
    // 重新获取用户列表的逻辑
  }
}
