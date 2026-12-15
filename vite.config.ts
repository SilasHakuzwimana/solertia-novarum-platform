import path from "path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(__dirname, ".") } },
  // `pnpm dev` serves the pages; the API runs beside it on 3004 (`pnpm dev:api`).
  server: { proxy: { "/api": "http://localhost:3004" } },
});
