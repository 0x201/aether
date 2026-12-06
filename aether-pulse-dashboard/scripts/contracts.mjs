import { execFileSync } from "node:child_process"
import { existsSync } from "node:fs"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

import openapiTS, { astToString } from "openapi-typescript"

export async function generateContracts(schemaPath, outputPath, { check = false } = {}) {
  const ast = await openapiTS(pathToFileURL(schemaPath), {
    alphabetize: true,
  })
  const contents =
    "// Generated from DyDanmaku.API OpenAPI. Run pnpm contracts:update; do not edit manually.\n" +
    astToString(ast)
  const previous = existsSync(outputPath) ? await readFile(outputPath, "utf8") : undefined

  if (check) {
    if (previous?.replace(/\r\n/g, "\n") !== contents) {
      throw new Error("API contracts are out of date. Run pnpm contracts:update.")
    }
    return
  }

  if (previous?.replace(/\r\n/g, "\n") !== contents) {
    await mkdir(path.dirname(outputPath), { recursive: true })
    await writeFile(outputPath, contents, "utf8")
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  if (args.some((arg) => arg !== "--build-api" && arg !== "--check")) {
    throw new Error("Usage: node scripts/contracts.mjs [--build-api] [--check]")
  }
  const frontend = path.resolve(fileURLToPath(new URL("..", import.meta.url)))
  const apiProject = path.resolve(frontend, "..", "orchestrator", "src", "DyDanmaku.API")

  if (args.includes("--build-api")) {
    const sdkDirectory = path.resolve(apiProject, "..", "..", ".dotnet")
    const localDotnet = path.join(
      sdkDirectory,
      process.platform === "win32" ? "dotnet.exe" : "dotnet",
    )
    const hasLocalSdk = existsSync(localDotnet)
    execFileSync(
      hasLocalSdk ? localDotnet : "dotnet",
      ["build", path.join(apiProject, "DyDanmaku.API.csproj"), "--nologo"],
      {
        cwd: apiProject,
        stdio: "inherit",
        env: hasLocalSdk
          ? {
              ...process.env,
              DOTNET_ROOT: sdkDirectory,
              PATH: `${sdkDirectory}${path.delimiter}${process.env.PATH ?? ""}`,
            }
          : process.env,
      },
    )
  }
  await generateContracts(
    path.join(apiProject, "openapi", "dydanmaku.json"),
    path.join(frontend, "src", "contracts", "dydanmaku.ts"),
    { check: args.includes("--check") },
  )
  console.info(args.includes("--check") ? "API contracts are current." : "API contracts generated.")
}
