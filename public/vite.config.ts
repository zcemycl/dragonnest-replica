import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";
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
  "/s3-audio": {
    target: CHRISTMAS_S3_ORIGIN,
    changeOrigin: true,
    rewrite: (p: string) => p.replace(/^\/s3-audio/, "/audio"),
  },
};

/** Dev server: models/<name>.glb from dir when it is there (a model not on S3 yet), else on to the S3 proxy. */
function localModels(dir: string): Plugin {
  return {
    name: "local-models",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = req.url?.match(/\/models\/([\w.-]+\.glb)(?:[?#]|$)/)?.[1],
          file = name && path.join(dir, name);
        if (!file || !fs.existsSync(file)) return next();
        res.setHeader("Content-Type", "model/gltf-binary");
        res.setHeader("Cache-Control", "no-cache");
        fs.createReadStream(file).pipe(res);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, "");
  const appBasename = (env.VITE_APP_BASENAME ?? "").replace(/\/$/, "");

  return {
    base: appBasename ? `${appBasename}/` : "/",
    plugins: [
      react(),
      tailwindcss(),
      localModels(env.LOCAL_MODELS_DIR || path.join(__dirname, "local-models")),
    ],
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
