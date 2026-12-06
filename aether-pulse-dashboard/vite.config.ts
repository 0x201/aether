import path from "node:path"

import { paraglideVitePlugin } from "@inlang/paraglide-js"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// https://vite.dev/config/
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  plugins: [
    paraglideVitePlugin({ project: "./project.inlang", outdir: "./src/paraglide" }),
    react(),
    tailwindcss(),
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "react-vendor",
              test: /\/react(?:-dom)?(?:\/|$)/,
            },
            {
              name: "signalr-vendor",
              test: /@microsoft\/signalr/,
            },
            {
              name: "icons-vendor",
              test: /@ant-design\/icons/,
            },
            {
              name: "date-fns-vendor",
              test: /date-fns/,
            },
          ],
        },
      },
    },
  },
  server: {
    host: true,
    port: parseInt(process.env.PORT ?? "5175"),
    proxy: {
      "/api": {
        target:
          process.env.services__dydanmakuapi__http__0 ||
          process.env.services__dydanmakuapi__https__0,
        changeOrigin: true,
        ws: true,
        secure: process.env["NODE_ENV"] !== "development",
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
})
