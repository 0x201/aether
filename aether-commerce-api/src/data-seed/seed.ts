import "reflect-metadata"
import "dotenv/config"
import { resolve } from "node:path"
import { pathToFileURL } from "node:url"

import { NestFactory } from "@nestjs/core"

import { DataSeedModule } from "./data-seed.module.js"
import { DataSeedService } from "./data-seed.service.js"

export async function runDataSeed(): Promise<void> {
  const app = await NestFactory.createApplicationContext(DataSeedModule, {
    abortOnError: false,
  })

  try {
    await app.get(DataSeedService).seedAsync()
  } finally {
    await app.close()
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  await runDataSeed()
}
