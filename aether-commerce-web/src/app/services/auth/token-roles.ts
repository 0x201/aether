import { KeycloakTokenParsed } from "keycloak-js"

export function getTokenRoles(token: KeycloakTokenParsed | undefined, clientId: string): string[] {
  return [
    ...new Set([
      ...(token?.realm_access?.roles ?? []),
      ...(token?.resource_access?.[clientId]?.roles ?? []),
    ]),
  ]
}
