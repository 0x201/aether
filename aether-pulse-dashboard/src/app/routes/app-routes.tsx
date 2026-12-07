import { createBrowserRouter, type RouteObject } from "react-router-dom"

import Layout from "../layouts"
import { routes, type AppRoute } from "./route-config"

function renderRoute(route: AppRoute): RouteObject {
  const Component = route.component

  if (!route.children?.length) {
    return { path: route.path, element: Component ? <Component /> : undefined }
  }

  const children: RouteObject[] = route.children.map(renderRoute)
  if (Component) children.unshift({ index: true, element: <Component /> })

  return { path: route.path, children }
}

export const appRouteObjects: RouteObject[] = [
  {
    element: <Layout />,
    children: routes.map(renderRoute),
  },
]

export const router = createBrowserRouter(appRouteObjects)
