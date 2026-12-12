export class KeycloakConfig {
  realm: string
  "auth-server-url": string
  resource: string
  credentials: { secret: string }
  "bearer-only": boolean
  "verify-token-audience": boolean
  "ssl-required": string
  "confidential-port": number
}
