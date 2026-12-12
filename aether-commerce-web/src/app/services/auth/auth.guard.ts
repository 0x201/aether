import { inject } from "@angular/core"
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from "@angular/router"
import Keycloak from "keycloak-js"

import { ConfigService } from "../config.service"
import { getTokenRoles } from "./token-roles"

const canActivateAuthRole: CanActivateFn = async (
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot,
): Promise<boolean | UrlTree> => {
  const router = inject(Router)
  const keycloakService = inject(Keycloak)
  const config = inject(ConfigService)

  // Check if user is authenticated
  if (!keycloakService.authenticated) {
    try {
      await keycloakService.login({ redirectUri: window.location.origin + state.url })
      return false
    } catch (error) {
      console.error("Login failed:", error)
      return router.parseUrl("/forbidden")
    }
  }

  try {
    await keycloakService.updateToken(30)
  } catch (error) {
    console.error("Session refresh failed:", error)
    return router.parseUrl("/forbidden")
  }

  // Get required role from route data
  const requiredRole = route.data["roles"]
  if (!requiredRole) {
    return true // No role required
  }

  // Extract roles using the same logic as in the backend
  const accessToken = keycloakService.tokenParsed
  if (!accessToken) {
    return router.parseUrl("/forbidden")
  }

  const userRoles = getTokenRoles(accessToken, config.getAuthorizationClientId())

  // Check if user has required role
  const requiredRoles = Array.isArray(requiredRole) ? requiredRole : [requiredRole]
  const hasRequiredRole = requiredRoles.some((role) => userRoles.includes(role))

  if (hasRequiredRole) {
    return true
  }

  return router.parseUrl("/forbidden")
}

export { canActivateAuthRole }
