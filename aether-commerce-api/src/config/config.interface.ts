export interface CacheConfig {
  host: string
  port: number
  username?: string
  password: string
  db: number
  ssl: boolean
  tls: {
    ca?: string
    rejectUnauthorized: boolean
  }
}

export interface MessagingConfig {
  host?: string
  port: number
  username?: string
  password?: string
  exchange: string
  queue: string
  routingKey: string
  virtualHost: string
  ssl: boolean
}

export interface KeycloakConfig {
  realm: string
  authServerUrl: string
  clientId: string
  clientSecret: string
  scopes?: Record<string, string>
}

export interface OtelConfig {
  OTEL_EXPORTER_OTLP_ENDPOINT: string
  OTEL_EXPORTER_OTLP_HEADERS: string
  OTEL_EXPORTER_OTLP_PROTOCOL: string
  OTEL_SERVICE_NAME: string
}

export interface DatabaseConfig {
  type: "postgres"
  username: string
  password: string
  host: string
  port: number
  database: string
  logging: boolean
  synchronize: boolean
  schema: string
  autoLoadEntities: boolean
}

export interface AppConfig {
  APP_VERSION: string
  PORT: number
  database: DatabaseConfig
  otel: OtelConfig
  keycloak: KeycloakConfig
  cache: CacheConfig
  messaging: MessagingConfig
}
