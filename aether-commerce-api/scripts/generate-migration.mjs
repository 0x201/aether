import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync } from "node:fs"
import { createRequire } from "node:module"
import { resolve } from "node:path"

const require = createRequire(import.meta.url)
const args = process.argv.slice(2)
const migrationName = args[0] === "--" ? args[1] : args[0]

if (!migrationName || !/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(migrationName)) {
  console.error("Usage: pnpm run migration:generate -- <migration-name>")
  process.exit(1)
}

const migrationDir = resolve("src/database/migrations")
if (!existsSync(migrationDir)) {
  mkdirSync(migrationDir, { recursive: true })
  console.log(`Created directory: ${migrationDir}`)
}

try {
  execFileSync(process.execPath, [require.resolve("@nestjs/cli/bin/nest.js"), "build"], {
    stdio: "inherit",
  })
  execFileSync(
    process.execPath,
    [
      require.resolve("typeorm/cli.js"),
      "migration:generate",
      "-d",
      resolve("dist/database/typeorm-migration.config.js"),
      resolve(migrationDir, migrationName),
    ],
    { stdio: "inherit" },
  )
  console.log(`Migration "${migrationName}" generated successfully!`)
} catch (error) {
  console.error("Error generating migration:", error instanceof Error ? error.message : error)
  process.exit(1)
}
