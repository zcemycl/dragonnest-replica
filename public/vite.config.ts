import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { CHRISTMAS_S3_ORIGIN } from "./src/constants/models";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const christmasProxy = {
  "/models": {
    target: CHRISTMAS_S3_ORIGIN,
    changeOrigin: true,
  },
  "/s3-assets": {
    target: CHRISTMAS_S3_ORIGIN,
    changeOrigin: true,
    rewrite: (p: string) => p.replace(/^\/s3-assets/, "/assets"),
  },
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, "");
  const appBasename = (env.VITE_APP_BASENAME ?? "").replace(/\/$/, "");

  return {
    base: appBasename ? `${appBasename}/` : "/",
    plugins: [react(), tailwindcss()],
    server: {
      host: true,
      port: 3000,
      proxy: christmasProxy,
    },
    preview: {
      host: true,
      port: 3000,
      proxy: christmasProxy,
    },
    build: {
      assetsDir: "assets",
      copyPublicDir: true,
      chunkSizeWarningLimit: 1200,
    },
    publicDir: "static",
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
