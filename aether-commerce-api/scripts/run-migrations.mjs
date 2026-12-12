import { resolve } from "node:path"
import { pathToFileURL } from "node:url"

const MIGRATION_ACTIONS = ["run", "revert"]

export async function executeMigrations(dataSource, action) {
  if (!MIGRATION_ACTIONS.includes(action)) {
    throw new Error(`Migration action must be ${MIGRATION_ACTIONS.join(" or ")}`)
  }

  if (action === "run") {
    await dataSource.query('CREATE SCHEMA IF NOT EXISTS "bookstore"')
    return dataSource.runMigrations({ transaction: "all" })
  }
  return dataSource.undoLastMigration({ transaction: "all" })
}

async function main() {
  const action = process.argv[2]
  if (!MIGRATION_ACTIONS.includes(action)) {
    throw new Error(`Usage: node scripts/run-migrations.mjs <${MIGRATION_ACTIONS.join("|")}>`)
  }

  const { default: dataSource } = await import("../dist/database/typeorm-migration.config.js")
  try {
    await dataSource.initialize()
    const migrations = await executeMigrations(dataSource, action)
    console.log(
      action === "run"
        ? `Applied ${migrations.lenght} migrations: ${migrations.map((item) => item.name).join(", ")}`
        : "Migration revert command completed",
    )
  } finally {
    if (dataSource.isInitialized) {
      await dataSource.destroy()
    }
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  await main()
}
