import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  SetMetadata,
  UnauthorizedException,
} from "@nestjs/common"
import { Reflector } from "@nestjs/core"
import type { Request } from "express"
import type { Grant } from "keycloak-connect"

import type { UserPayload } from "../shared/services/user-context.service.js"
import { KeycloakStrategy } from "./keycloak.strategy.js"

type AuthenticatedRequest = Request & {
  kauth?: { grant: Grant }
  user?: UserPayload
}

const KEYCLOAK_CONNECTION_ERROR_CODES = new Set([
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
  "CERT_HAS_EXPIRED",
  "ERR_TLS_CERT_ALTNAME_INVALID",
  "ERR_SSL_WRONG_VERSION_NUMBER",
  "EPROTO",
  "ECONNREFUSED",
  "ECONNRESET",
  "ENOTFOUND",
  "EAI_AGAIN",
  "ETIMEDOUT",
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function getValidationFailureReason(error: unknown): string {
  if (error instanceof UnauthorizedException) {
    return error.message
  }
  if (error instanceof Error) {
    const status = /^([1-5]\d{2}):/.exec(error.message)?.[1]
    if (status) {
      return `Keycloak returned HTTP ${status}`
    }
    if (
      isRecord(error) &&
      typeof error.code === "string" &&
      KEYCLOAK_CONNECTION_ERROR_CODES.has(error.code)
    ) {
      return `Keycloak connection failed (${error.code})`
    }
  }
  return "Keycloak validation failed"
}

function readRoles(value: unknown): string[] {
  if (value === undefined) return []
  if (isRecord(value) && value.roles === undefined) return []
  if (
    !isRecord(value) ||
    !Array.isArray(value.roles) ||
    !value.roles.every((role): role is string => typeof role === "string")
  ) {
    throw new UnauthorizedException("Invalid role claims")
  }
  return value.roles
}

@Injectable()
export class AuthGuard implements CanActivate {
  private readonly logger = new Logger(AuthGuard.name)

  constructor(
    private reflector: Reflector,
    private keycloakStrategy: KeycloakStrategy,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isAllowAnonymous = this.reflector.getAllAndOverride<boolean>(ALLOW_ANONYMOUS, [
      context.getHandler(),
      context.getClass(),
    ])

    if (isAllowAnonymous) {
      return true
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const authHeader = request.headers?.authorization

    if (!authHeader?.startsWith("Bearer ")) {
      this.logger.error("Authentication failed: No Bearer token found")
      throw new UnauthorizedException()
    }

    const token = authHeader.slice(7)
    const grantManager = this.keycloakStrategy.getKeycloakInstance().grantManager
    let validationStage = "token introspection"

    try {
      const validatedToken = await grantManager.validateAccessToken(token)
      if (validatedToken !== token) {
        throw new UnauthorizedException("Token is inactive")
      }

      validationStage = "token verification"
      const grant = await grantManager.createGrant(JSON.stringify({ access_token: token }))
      validationStage = "identity claims"
      const accessToken = grant.access_token
      if (!accessToken || !("content" in accessToken) || !isRecord(accessToken.content)) {
        throw new UnauthorizedException("Missing access token claims")
      }

      const claims = accessToken.content
      if (typeof claims.sub !== "string" || !claims.sub) {
        throw new UnauthorizedException("Missing token subject")
      }

      if (claims.resource_access !== undefined && !isRecord(claims.resource_access)) {
        throw new UnauthorizedException("Invalid resource claims")
      }
      const clientRoles = isRecord(claims.resource_access)
        ? claims.resource_access[this.keycloakStrategy.getKeycloakConfig().resource]
        : undefined
      request.user = {
        sub: claims.sub,
        username: typeof claims.preferred_username === "string" ? claims.preferred_username : "",
        email: typeof claims.email === "string" ? claims.email : "",
        roles: [...new Set([...readRoles(claims.realm_access), ...readRoles(clientRoles)])],
      }

      request.kauth = { grant }
      return true
    } catch (error) {
      const reason = getValidationFailureReason(error)
      this.logger.error(`Authentication failed during ${validationStage}: ${reason}`)
      throw new UnauthorizedException()
    }
  }
}

export const ALLOW_ANONYMOUS = "AllowAnonymous"
export const AllowAnonymous = () => SetMetadata(ALLOW_ANONYMOUS, true)
