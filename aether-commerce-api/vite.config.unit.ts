import { resolve } from "node:path"

import testconfigPaths from "vite-tsconfig-paths"
import { defineConfig } from "vitest/config"

export default defineConfig({
  plugins: [testconfigPaths()],
  test: {
    globals: true,
    environment: "node",
    include: [
      "src/config/configuration.spec.ts",
      "src/cache/redis/redis.service.spec.ts",
      "src/menus/menus.service.spec.ts",
      "src/books/books.contracts.spec.ts",
      "src/auth/auth.guard.spec.ts",
      "src/authors/authors.controller.spec.ts",
    ],
  },
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./"),
    },
  },
})
