export interface Environment {
  BOOKSTOREAPI_HTTP?: string
  BOOKSTOREAPI_HTTPS?: string
  BOOKSTOREAPI_CLIENT_ID?: string
  KEYCLOAK_HTTP?: string
  KEYCLOAK_HTTPS?: string
  KEYCLOAK_REALM?: string
  KEYCLOAK_CLIENT_ID?: string
}

declare global {
  interface Window {
    env?: Environment
  }
}
