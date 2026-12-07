import { readFileSync } from "fs"
import { join } from "path"

import * as yaml from "js-yaml"

import { AppConfig } from "./config.interface.js"

const YAML_CONFIG_FILENAME = `${process.env.NODE_ENV}.yaml`

function getRedisCaPath(): string | undefined {
  const redisCaPath = process.env.REDIS_TLS_CA
  if (redisCaPath) {
    return redisCaPath
  }

  const sslCertDir = process.env.SSL_CERT_DIR
  return sslCertDir ? join(sslCertDir, "cert.pem") : undefined
}

function getBooleanEnvironmentVariable(name: string, fallback: boolean): boolean {
  const value = process.env[name]?.toLowerCase()
  if (value === undefined) {
    return fallback
  }

  if (value === "true") {
    return true
  }

  if (value === "false") {
    return false
  }

  throw new Error(`${name} must be "true" or "false"`)
}

function getIntegerEnvironmentVariable(
  name: string,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  const value = process.env[name]
  const parsedValue = value === undefined ? fallback : Number(value)
  if (!Number.isInteger(parsedValue) || parsedValue < minimum || parsedValue > maximum) {
    throw new Error(`${name} must be an integer between ${minimum} and ${maximum}`)
  }
  return parsedValue
}

export default () => {
  const config = yaml.load(
    readFileSync(join(import.meta.dirname, YAML_CONFIG_FILENAME), "utf8"),
  ) as AppConfig

  const redisCaPath = getRedisCaPath()
  const redisTlsEnabled = getBooleanEnvironmentVariable("REDIS_TLS_ENABLED", config.cache.ssl)

  config.cache = {
    ...config.cache,
    host: process.env.REDIS_HOST || config.cache.host || "localhost",
    port: getIntegerEnvironmentVariable("REDIS_PORT", config.cache.port ?? 6379, 1, 65533),
    db: getIntegerEnvironmentVariable("REDIS_DB", config.cache.db ?? 0, 0, Number.MAX_SAFE_INTEGER),
    password: process.env.REDIS_PASSWORD ?? config.cache.password ?? "",
    ssl: redisTlsEnabled,
    tls: {
      ...config.cache.tls,
      ...(redisCaPath ? { ca: redisCaPath } : {}),
      rejectUnauthorized: getBooleanEnvironmentVariable(
        "REDIS_TLS_REJECT_UNAUTHORIZED",
        config.cache.tls?.rejectUnauthorized ?? true,
      ),
    },
  }

  config.database = {
    ...config.database,
    host: process.env.BOOKSTOREDB_HOST || "localhost",
    database: process.env.BOOKSTOREDB_DATABASENAME || "digital-experience-api-db",
    username: process.env.BOOKSTOREDB_USERNAME || "",
    password: process.env.BOOKSTOREDB_PASSWORD || "",
    port: parseInt(process.env.BOOKSTOREDB_PORT || "3012"),
  }

  config.messaging = {
    ...config.messaging,
    host: process.env.EVENTBUS_HOST || "localhost",
    port: parseInt(process.env.EVENTBUS_PORT || "5762"),
    username: process.env.EVENTBUS_USERNAME || "guest",
    password: process.env.EVENTBUS_PASSWORD || "",
  }

  config.otel = {
    ...config.otel,
    OTEL_EXPORTER_OTLP_ENDPOINT: process.env.OTEL_EXPORTER_OTLP_ENDPOINT || "",
    OTEL_EXPORTER_OTLP_HEADERS: process.env.OTEL_EXPORTER_OTLP_HEADERS || "",
    OTEL_EXPORTER_OTLP_PROTOCOL: process.env.OTEL_EXPORTER_OTLP_PROTOCOL || "",
    OTEL_SERVICE_NAME: process.env.OTEL_SERVICE_NAME || "",
  }

  config.keycloak = {
    ...config.keycloak,
    realm: process.env.KEYCLOAK_REALM || config.keycloak.realm,
    authServerUrl:
      process.env.KEYCLOAK_HTTP || process.env.KEYCLOAK_HTTPS || config.keycloak.authServerUrl,
    clientId: process.env.KEYCLOAK_CLIENT_ID || config.keycloak.clientId,
    clientSecret: process.env.KEYCLOAK_CLIENT_SECRET || config.keycloak.clientSecret,
    scopes: config.keycloak.scopes,
  }

  return config
}
