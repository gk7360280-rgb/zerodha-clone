import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // In development, forward /api calls to the Express server
    proxy: { "/api": { target: "http://localhost:5000", changeOrigin: true } },
  },
  build: {
    chunkSizeWarningLimit: 800,
  },
});
