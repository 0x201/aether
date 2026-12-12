import { existsSync, readFileSync } from "fs"
import { join } from "path"

import { load } from "js-yaml"

import { AppConfig, DatabaseConfig } from "./config.interface.js"
import {
  EnvironmentProperties,
  loadDatabaseEnvironment,
  loadEnvironment,
} from "./environment.loader.js"

type ConfigurationValues = Record<string, unknown>

function object(value: unknown, name: string): ConfigurationValues {
  if (value === undefined) {
    return {}
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${name} must be an object`)
  }
  return Object.fromEntries(Object.entries(value))
}

function text(value: unknown, name: string, fallback?: string, allowEmpty = false): string {
  const result = value === undefined ? fallback : value
  if (typeof result !== "string" || (!allowEmpty && result.trim() === "")) {
    throw new Error(`${name} must be ${allowEmpty ? "a string" : "a non-empty string"}`)
  }
  return result
}

function integer(value: unknown, name: string, fallback: number, min: number, max: number): number {
  const result = value === undefined ? fallback : value
  if (
    (typeof result !== "number" && (typeof result !== "string" || !/^\d+$/.test(result))) ||
    !Number.isSafeInteger(Number(result)) ||
    Number(result) < min ||
    Number(result) > max
  ) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`)
  }
  return Number(result)
}

function boolean(value: unknown, name: string, fallback: boolean): boolean {
  if (value === undefined) return fallback
  if (typeof value === "boolean") return value
  if (typeof value === "string" && value.toLowerCase() === "true") return true
  if (typeof value === "string" && value.toLowerCase() === "false") return false
  throw new Error(`${name} must be "true" or "false"`)
}

function readYaml(path: string): ConfigurationValues {
  const contents = readFileSync(path, "utf8")
  try {
    return object(load(contents), "Configuration")
  } catch {
    throw new Error(`Invalid YAML configuration file: ${path}`)
  }
}

function mergeSection(
  defaults: ConfigurationValues,
  overrides: ConfigurationValues,
  section: string,
): ConfigurationValues {
  const base = object(defaults[section], section)
  const override = object(overrides[section], section)
  const merged = { ...base, ...override }

  if (section === "cache") {
    merged.tls = { ...object(base.tls, "cache.tls"), ...object(override.tls, "cache.tls") }
  }
  if (section === "keycloak") {
    merged.scopes = {
      ...object(base.scopes, "keycloak.scopes"),
      ...object(override.scopes, "keycloak.scopes"),
    }
  }
  return merged
}

function loadYaml(env: NodeJS.ProcessEnv): ConfigurationValues {
  const directory = import.meta.dirname
  const defaults = readYaml(join(directory, "default.yaml"))
  const profile = env.APP_ENV ?? env.TYPEFORM_ENV ?? env.NODE_ENV ?? "development"
  if (!/^[a-zA-Z0-9_-]+$/.test(profile)) {
    throw new Error("APP_ENV, TYPEFORM_ENV or NODE_ENV must be a configuration profile name")
  }

  const profileName = profile.toLowerCase()
  if (profileName === "default") return defaults

  const path = join(directory, `${profileName}.yaml`)
  if (!existsSync(path)) {
    if (env.APP_ENV !== undefined || env.TYPEFORM_ENV !== undefined) {
      throw new Error(`Configuration profile file does not exist: ${path}`)
    }
    return defaults
  }

  const overrides = readYaml(path)
  const merged = { ...defaults, ...overrides }
  for (const section of ["database", "cache", "messaging", "keycloak", "otel"]) {
    merged[section] = mergeSection(defaults, overrides, section)
  }
  return merged
}

function databaseConfig(
  yaml: ConfigurationValues,
  environment?: EnvironmentProperties,
): DatabaseConfig {
  const values = environment ?? yaml
  return {
    type: "postgres",
    host: text(values.host, "database.host"),
    port: integer(values.port, "database.port", 5432, 1, 65535),
    database: text(values.database, "database.database"),
    username: text(values.username, "database.username"),
    password: text(values.password, "database.password", undefined, true),
    schema: text(yaml.schema, "database.schema", "public"),
    synchronize: boolean(yaml.synchronize, "database.synchronize", false),
    logging: boolean(yaml.logging, "database.logging", false),
    autoLoadEntities: boolean(yaml.autoLoadEntities, "database.autoLoadEntities", false),
  }
}

export function loadDatabaseConfig(env: NodeJS.ProcessEnv = process.env): DatabaseConfig {
  return databaseConfig(object(loadYaml(env).database, "database"), loadDatabaseEnvironment(env))
}

export function loadConfiguration(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const yaml = loadYaml(env)
  const environment = loadEnvironment(env)
  const cache = object(yaml.cache, "cache")
  const cacheConnection = environment.cache.connection ?? cache
  const tls = { ...object(cache.tls, "cache.tls"), ...environment.cache.tls }
  const messaging = object(yaml.messaging, "messaging")
  const messagingConnection = environment.messaging ?? messaging
  const keycloak: ConfigurationValues = {
    ...object(yaml.keycloak, "keycloak"),
    ...environment.keycloak,
  }
  const otel = { ...object(yaml.otel, "otel"), ...environment.otel }
  const authServerUrl = text(keycloak.authServerUrl, "keycloak.authServerUrl")

  if (
    !URL.canParse(authServerUrl) ||
    !["http:", "https:"].includes(new URL(authServerUrl).protocol)
  ) {
    throw new Error("keycloak.authServerUrl must be an HTTP or HTTPS URL")
  }

  const scopes = object(keycloak.scopes, "keycloak.scopes")
  return {
    APP_VERSION: text(environment.app.APP_VERSION ?? yaml.APP_VERSION, "APP_VERSION", "0.0.1"),
    PORT: integer(environment.app.PORT ?? yaml.PORT ?? yaml.HTTP_PORT, "PORT", 3000, 1, 65535),
    database: databaseConfig(object(yaml.database, "database"), environment.database),
    cache: {
      host: text(cacheConnection.host, "cache.host"),
      port: integer(cacheConnection.port, "cache.port", 6379, 1, 65535),
      username:
        cacheConnection.username === undefined
          ? undefined
          : text(cacheConnection.username, "cache.username"),
      password: text(cacheConnection.password, "cache.password", "", true),
      db: integer(environment.cache.db ?? cache.db, "cache.db", 0, 0, Number.MAX_SAFE_INTEGER),
      ssl: boolean(environment.cache.ssl ?? cache.ssl, "cache.ssl", false),
      tls: {
        ca: tls.ca === undefined ? undefined : text(tls.ca, "cache.tls.ca"),
        rejectUnauthorized: boolean(tls.rejectUnauthorized, "cache.tls.rejectUnauthorized", true),
      },
    },
    messaging: {
      ...(messagingConnection.host === undefined
        ? {}
        : {
            host: text(messagingConnection.host, "messaging.host"),
            username: text(messagingConnection.username, "messaging.username"),
            password: text(messagingConnection.password, "messaging.password", undefined, true),
          }),
      port: integer(messagingConnection.port, "messaging.port", 5672, 1, 65535),
      exchange: text(messaging.exchange, "messaging.exchange"),
      queue: text(messaging.queue, "messaging.queue"),
      routingKey: text(messaging.routingKey, "messaging.routingKey", "", true),
      virtualHost: text(
        environment.messagingOptions.virtualHost ?? messaging.virtualHost,
        "messaging.virtualHost",
        "/",
      ),
      ssl: boolean(environment.messagingOptions.ssl ?? messaging.ssl, "messaging.ssl", false),
    },
    keycloak: {
      realm: text(keycloak.realm, "keycloak.realm"),
      authServerUrl,
      clientId: text(keycloak.clientId, "keycloak.clientId"),
      clientSecret: text(keycloak.clientSecret, "keycloak.clientSecret", "", true),
      scopes: Object.fromEntries(
        Object.entries(scopes).map(([key, value]) => [
          key,
          text(value, `keycloak.scopes.${key}`, undefined, true),
        ]),
      ),
    },
    otel: {
      OTEL_EXPORTER_OTLP_ENDPOINT: text(
        otel.OTEL_EXPORTER_OTLP_ENDPOINT,
        "otel.OTEL_EXPORTER_OTLP_ENDPOINT",
        "",
        true,
      ),
      OTEL_EXPORTER_OTLP_HEADERS: text(
        otel.OTEL_EXPORTER_OTLP_HEADERS,
        "otel.OTEL_EXPORTER_OTLP_HEADERS",
        "",
        true,
      ),
      OTEL_EXPORTER_OTLP_PROTOCOL: text(
        otel.OTEL_EXPORTER_OTLP_PROTOCOL,
        "otel.OTEL_EXPORTER_OTLP_PROTOCOL",
        "",
        true,
      ),
      OTEL_SERVICE_NAME: text(otel.OTEL_SERVICE_NAME, "otel.OTEL_SERVICE_NAME", "", true),
    },
  }
}

export default () => loadConfiguration()
