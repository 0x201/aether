import { ChangeDetectionStrategy, Component, inject } from "@angular/core"
import { MatButtonModule } from "@angular/material/button"
import { MatIconModule } from "@angular/material/icon"
import { ActivatedRoute, RouterLink } from "@angular/router"

@Component({
  standalone: true,
  imports: [MatButtonModule, MatIconModule, RouterLink],
  template: `<div class="feedback">
    <span class="eyebrow">AETHER WORKSPACE</span>
    <h1>{{ route.snapshot.data["title"] }}</h1>
    <p>{{ route.snapshot.data["message"] }}</p>
    <a mat-flat-button routerLink="/home"
      >Back to workspace<mat-icon iconPositionEnd>arrow_forward</mat-icon></a
    >
  </div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccessPage {
  readonly route = inject(ActivatedRoute)
}
