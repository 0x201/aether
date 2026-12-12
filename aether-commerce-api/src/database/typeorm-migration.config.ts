import { join } from "path"

import "dotenv/config"
import { DataSource } from "typeorm"

import { loadDatabaseConfig } from "../config/configuration.js"

const config = loadDatabaseConfig()

export default new DataSource({
  type: config.type,
  host: config.host,
  port: config.port,
  username: config.username,
  password: config.password,
  database: config.database,
  logging: config.logging,
  synchronize: false,
  migrationsTransactionMode: "all",
  schema: config.schema,
  entities: [join(import.meta.dirname, "..", "**", "*.entity{.ts,.js}")],
  migrations: [join(import.meta.dirname, "migrations", "**", "*{.ts,.js}")],
})
