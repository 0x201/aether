import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import path from "path";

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
    browser: {
      provider: playwright(),
      enabled: true,
      instances: [{ browser: "chromium" }],
    },
    globals: true,
    projects: [
      {
        test: {
          name: "unit",
          include: ["./test/unit/*.{test,spec}.{ts,tsx}"],
        },
      },
      {
        test: {
          name: "e2e",
          include: ["./test/e2e/*.{test,spec}.{ts,tsx}"],
        },
      },
    ],
  },
});
