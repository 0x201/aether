import { BreakpointObserver } from "@angular/cdk/layout"
import { ScrollingModule } from "@angular/cdk/scrolling"
import { CommonModule } from "@angular/common"
import { Component, inject, ChangeDetectionStrategy, signal, computed, effect } from "@angular/core"
import { toSignal } from "@angular/core/rxjs-interop"
import { FormsModule } from "@angular/forms"
import { MatButtonModule } from "@angular/material/button"
import { MatIconModule } from "@angular/material/icon"
import { MatListModule } from "@angular/material/list"
import { MatMenuModule } from "@angular/material/menu"
import { MatProgressBarModule } from "@angular/material/progress-bar"
import { MatSelectModule } from "@angular/material/select"
import { MatSidenavModule } from "@angular/material/sidenav"
import { MatToolbarModule } from "@angular/material/toolbar"
import { MatTreeModule } from "@angular/material/tree"
import { RouterOutlet, RouterModule } from "@angular/router"
import Keycloak from "keycloak-js"
import { map } from "rxjs/operators"

import { RecursiveMenu } from "./menus/menu-item/recursive-menu"
import { buildMenuTree } from "./menus/menu-tree"
import { getApiErrorMessage } from "./services/api-error"
import { UsersService } from "./services/users.service"

@Component({
  selector: "app-root",
  templateUrl: "./app.html",
  styleUrl: "./app.scss",
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatToolbarModule,
    MatButtonModule,
    MatSidenavModule,
    MatListModule,
    MatIconModule,
    MatMenuModule,
    MatSelectModule,
    MatProgressBarModule,
    MatSidenavModule,
    RouterOutlet,
    MatTreeModule,
    FormsModule,
    ScrollingModule,
    RecursiveMenu,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  readonly userService = inject(UsersService)
  private readonly keycloak = inject(Keycloak)
  readonly isHandset = toSignal(
    inject(BreakpointObserver)
      .observe("(max-width: 960px)")
      .pipe(map((result) => result.matches)),
    { initialValue: false },
  )

  readonly opened = signal(true)
  readonly actionError = signal<string | null>(null)
  readonly menuTree = computed(() => buildMenuTree(this.userService.userMenus$()))
  readonly username = computed(
    () => this.userService.currentUser$()?.preferred_username || "Your workspace",
  )

  readonly accessLabel = computed(() =>
    this.userService.getCurrentUserRoles().includes("admin") ? "Administrator" : "Member",
  )

  constructor() {
    effect(() => this.opened.set(!this.isHandset()))
  }

  closeMobileNavigation(): void {
    if (this.isHandset()) this.opened.set(false)
  }

  login(): void {
    this.actionError.set(null)
    this.keycloak.login().catch((error: unknown) => this.actionError.set(getApiErrorMessage(error)))
  }

  logout(): void {
    this.userService.clearSession()
    this.actionError.set(null)
    this.keycloak
      .logout({ redirectUri: window.location.origin })
      .catch((error: unknown) => this.actionError.set(getApiErrorMessage(error)))
  }
}
