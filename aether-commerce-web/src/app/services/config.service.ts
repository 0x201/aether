import { Injectable } from "@angular/core"

import { Environment } from "../../types/envrionment.type"

@Injectable({
  providedIn: "root",
})
export class ConfigService {
  private config: Environment
  constructor() {
    this.config = window.env ?? {}
  }

  getApiEndpoint(): string {
    const endpoint = (
      this.config.BOOKSTOREAPI_HTTPS ||
      this.config.BOOKSTOREAPI_HTTP ||
      "/api"
    ).replace(/\/+$/, "")
    if (endpoint === "/api") return endpoint
    const url = new URL(endpoint, window.location.origin)
    if (!["http", "https"].includes(url.protocol)) {
      throw new Error("The API endpoint must use HTTP or HTTPS")
    }
    return `${url.origin}${url.pathname.replace(/\/+$/, "").replace(/\/api$/, "")}/api`
  }

  getAuthorizationClientId(): string {
    return this.config.BOOKSTOREAPI_CLIENT_ID || "bookstoreapi"
  }
}
