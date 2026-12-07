import path from "path"

import { defineConfig } from "vitest/config"

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  test: {
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
    },
    globals: true,
    projects: [
      {
        test: {
          name: "unit",
          include: ["./test/unit/*.{test,spec}.{ts,tsx}"],
        },
      },
    ],
  },
})
