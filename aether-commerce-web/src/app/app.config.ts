import { HttpInterceptorFn, provideHttpClient, withInterceptors } from "@angular/common/http"
import {
  ApplicationConfig,
  inject,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from "@angular/core"
import { provideNativeDateAdapter } from "@angular/material/core"
import { provideRouter, withComponentInputBinding } from "@angular/router"
import {
  AutoRefreshTokenService,
  provideKeycloak,
  UserActivityService,
  withAutoRefreshToken,
  createInterceptorCondition,
  IncludeBearerTokenCondition,
  includeBearerTokenInterceptor,
  INCLUDE_BEARER_TOKEN_INTERCEPTOR_CONFIG,
} from "keycloak-angular"

import { routes } from "./app.routes"
import { ConfigService } from "./services/config.service"

function getUrlCondition(configService: ConfigService): IncludeBearerTokenCondition {
  const apiEndpoint = configService.getApiEndpoint()
  const escaped = apiEndpoint.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

  return createInterceptorCondition<IncludeBearerTokenCondition>({
    urlPattern: new RegExp(`^${escaped}(?:[/?]|$)`),
    bearerPrefix: "Bearer",
  })
}

export const apiEndpointInterceptor: HttpInterceptorFn = (request, next) => {
  const endpoint = inject(ConfigService).getApiEndpoint()
  return next(
    /^\/api(?:[/?]|$)/.test(request.url)
      ? request.clone({ url: endpoint + request.url.slice(4) })
      : request,
  )
}

const environment = window.env ?? {}

export const appConfig: ApplicationConfig = {
  providers: [
    provideKeycloak({
      config: {
        url: environment.KEYCLOAK_HTTPS || environment.KEYCLOAK_HTTP || "https://localhost:8080",
        realm: environment.KEYCLOAK_REALM || "aether",
        clientId: environment.KEYCLOAK_CLIENT_ID || "bookstoreapp",
      },
      initOptions: {
        onLoad: "check-sso",
        silentCheckSsoRedirectUri: window.location.origin + "/silent-check-sso.html",
      },
      features: [
        withAutoRefreshToken({
          onInactivityTimeout: "logout",
          sessionTimeout: 60000,
        }),
      ],
      providers: [AutoRefreshTokenService, UserActivityService],
    }),
    {
      provide: INCLUDE_BEARER_TOKEN_INTERCEPTOR_CONFIG,
      useFactory: (config: ConfigService) => [getUrlCondition(config)],
      deps: [ConfigService],
    },
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([apiEndpointInterceptor, includeBearerTokenInterceptor])),
    provideNativeDateAdapter(),
    ConfigService,
  ],
}
