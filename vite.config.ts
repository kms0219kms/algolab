import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import { tanstackRouter } from "@tanstack/router-plugin/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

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
  },
})
