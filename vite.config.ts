import { resolve } from "node:path"

import { defineConfig } from "vite"

import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { tanstackRouter } from "@tanstack/router-plugin/vite"

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    // The router plugin must run before the React plugin.
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
  worker: {
    format: "es",
  },
  build: {
    // The entry chunk is framework code (react-dom, Base UI, TanStack Router) ≈ 185 kB gzip.
    // Route components and Recharts are already split; raise the warning threshold accordingly.
    chunkSizeWarningLimit: 600,

    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            const parts = id.split("node_modules/")[1].split("/")

            // @로 시작하는 스코프 패키지는 @scope/package 형태로 묶음
            return parts[0].startsWith("@")
              ? `${parts[0]}/${parts[1]}`
              : parts[0]
          }
        },
      },
    },
  },
})
