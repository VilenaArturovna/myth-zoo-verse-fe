import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { API_PROXY_CONTEXT, createApiProxy, NGROK_HOST } from "./dev/apiProxy";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    allowedHosts: [NGROK_HOST],
    proxy: { [API_PROXY_CONTEXT]: createApiProxy() },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
