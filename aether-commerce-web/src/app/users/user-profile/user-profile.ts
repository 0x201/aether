import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from "@angular/core"
import { MatButtonModule } from "@angular/material/button"
import { MatCardModule } from "@angular/material/card"
import { MatChipsModule } from "@angular/material/chips"
import { MatIconModule } from "@angular/material/icon"
import { MatListModule } from "@angular/material/list"
import { RouterModule } from "@angular/router"
import Keycloak from "keycloak-js"

import { getApiErrorMessage } from "@/app/services/api-error"
import { UsersService } from "@/app/services/users.service"

@Component({
  selector: "app-user-profile",
  templateUrl: "./user-profile.html",
  styleUrl: "./user-profile.scss",
  standalone: true,
  imports: [
    MatButtonModule,
    MatCardModule,
    MatChipsModule,
    MatIconModule,
    MatListModule,
    RouterModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserProfileComponent implements OnInit {
  ngOnInit(): void {
    throw new Error("Method not implemented.")
  }
  private readonly users = inject(UsersService)
  private readonly keycloak = inject(Keycloak)
  readonly error = signal<string | null>(null)
  readonly userProfile = computed(() => ({
    username: this.users.currentUser$()?.preferred_username || "Not available",
    nickname: this.users.currentUser$()?.name || "Not available",
    roles: this.users.getCurrentUserRoles().map((name) => ({ name })),
  }))

  logout(): void {
    this.users.clearSession()
    this.keycloak
      .logout({ redirectUri: window.location.origin })
      .catch((error: unknown) => this.error.set(getApiErrorMessage(error)))
  }
}
