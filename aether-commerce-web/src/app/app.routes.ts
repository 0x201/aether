import { Routes } from "@angular/router"

import { BooksRoutes } from "@/app/books/books.route"
import { MenusRoutes } from "@/app/menus/menus.route"
import { canActivateAuthRole } from "@/app/services/auth/auth.guard"
import { UsersRoutes } from "@/app/users/users.route"

export const routes: Routes = [
  {
    path: "",
    redirectTo: "/home",
    pathMatch: "full",
  },
  ...BooksRoutes,
  ...UsersRoutes,
  ...MenusRoutes,
  {
    path: "home",
    loadComponent: () => import("./home/home").then((mod) => mod.Home),
    canActivate: [canActivateAuthRole],
  },
  {
    path: "forbidden",
    loadComponent: () => import("./access-page").then((mod) => mod.AccessPage),
    data: {
      title: "This space needs a different key.",
      message:
        "Your account does not have  access, or your session could not be verified. Sign in again or contact your administrator.",
    },
  },
  {
    path: "**",
    loadComponent: () => import("./access-page").then((mod) => mod.AccessPage),
    data: {
      title: "A page yet to be discovered.",
      message: "We could not find this page. Return to your workspace to continue exploring.",
    },
  },
]
