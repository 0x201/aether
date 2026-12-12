import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/model-migrations.spec.mjs"],
    fileParallelism: false,
    testTimeout: 30000,
  },
})
