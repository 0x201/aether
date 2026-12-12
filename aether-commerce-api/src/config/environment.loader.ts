import { join } from "node:path"

export type EnvironmentProperties = Record<string, string>

function properties(
  env: NodeJS.ProcessEnv,
  mapping: Record<string, string>,
): EnvironmentProperties {
  return Object.fromEntries(
    Object.entries(mapping)
      .filter(([, variable]) => env[variable] !== undefined)
      .map(([key, variable]) => [key, env[variable]!]),
  )
}

function connection(
  env: NodeJS.ProcessEnv,
  mapping: Record<string, string>,
  required: string[],
  connectionStringVariable: string,
): EnvironmentProperties | undefined {
  const values = properties(env, mapping)
  if (Object.keys(values).length === 0) {
    if (env[connectionStringVariable] !== undefined) {
      throw new Error(
        `${connectionStringVariable}: requires explicit resource property environment variables; connection strings are not parsed`,
      )
    }
    return undefined
  }

  for (const key of required) {
    if (values[key] === undefined || (key === "password" && values[key] === "")) {
      throw new Error(
        `${mapping[key]} is required when configuring this connection through environment variables`,
      )
    }
  }
  return values
}

export function loadDatabaseEnvironment(env: NodeJS.ProcessEnv): EnvironmentProperties | undefined {
  return connection(
    env,
    {
      host: "BOOKSTOREDB_HOST",
      port: "BOOKSTOREDB_PORT",
      database: "BOOKSTOREDB_DATABASENAME",
      username: "BOOKSTOREDB_USERNAME",
      password: "BOOKSTOREDB_PASSWORD",
    },
    ["host", "database", "username", "password"],
    "connectionStrings__bookstoredb",
  )
}

export function loadEnvironment(env: NodeJS.ProcessEnv) {
  const ca = env.REDIS_TLS_CA ?? (env.SSL_CERT_DIR ? join(env.SSL_CERT_DIR, "cert.pem") : undefined)

  return {
    database: loadDatabaseEnvironment(env),
    cache: {
      connection: connection(
        env,
        {
          host: "REDIS_HOST",
          port: "REDIS_PORT",
          username: "REDIS_USERNAME",
          password: "REDIS_PASSWORD",
        },
        ["host"],
        "ConnectionStrings__redis",
      ),
      db: env.REDIS_DB,
      ssl: env.REDIS_TLS_ENABLED,
      tls: {
        ...(ca === undefined ? {} : { ca }),
        rejectUnauthorized: env.REDIS_TLS_REJECT_UNAUTHORIZED,
      },
    },
    messaging: connection(
      env,
      {
        host: "EVENTBUS_HOST",
        port: "EVENTBUS_PORT",
        username: "EVENTBUS_USERNAME",
        password: "EVENTBUS_PASSWORD",
      },
      ["host", "username", "password"],
      "ConnectionStrings__eventbus",
    ),
    messagingOptions: properties(env, {
      virtualHost: "EVENTBUS_VIRTUAL_HOST",
      ssl: "EVENTBUS_TLS_ENABLED",
    }),
    keycloak: {
      ...properties(env, {
        realm: "KEYCLOAK_REALM",
        clientId: "KEYCLOAK_CLIENT_ID",
        clientSecret: "KEYCLOAK_CLIENT_SECRET",
      }),
      ...(env.KEYCLOAK_HTTPS !== undefined || env.KEYCLOAK_HTTP !== undefined
        ? { authServerUrl: env.KEYCLOAK_HTTPS ?? env.KEYCLOAK_HTTP }
        : {}),
    },
    otel: properties(env, {
      OTEL_EXPORTER_OTLP_ENDPOINT: "OTEL_EXPORTER_OTLP_ENDPOINT",
      OTEL_EXPORTER_OTLP_HEADERS: "OTEL_EXPORTER_OTLP_HEADERS",
      OTEL_EXPORTER_OTLP_PROTOCOL: "OTEL_EXPORTER_OTLP_PROTOCOL",
      OTEL_SERVICE_NAME: "OTEL_SERVICE_NAME",
    }),
    app: properties(env, { PORT: "PORT", APP_VERSION: "APP_VERSION" }),
  }
}
