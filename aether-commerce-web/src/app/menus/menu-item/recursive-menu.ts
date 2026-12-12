import { ChangeDetectionStrategy, Component, computed, input, output, signal } from "@angular/core"
import { MatIconModule } from "@angular/material/icon"
import { RouterModule } from "@angular/router"

import { Menu } from "../../models/menu.model"

@Component({
  selector: "recursive-menu",
  standalone: true,
  templateUrl: "./recursive-menu.html",
  styleUrl: "./recursive-menu.scss",
  imports: [RouterModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecursiveMenu {
  readonly menu = input.required<Menu>()
  readonly level = input(0)

  readonly selected = output<void>()
  readonly expanded = signal(true)
  readonly hasChildren = computed(() => !!this.menu().children?.length)
}
