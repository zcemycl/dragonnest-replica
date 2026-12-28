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

/**
 * Dev server: a file that is in `dir` is served from there (not on S3 yet), else on to the S3 proxy.
 * `url` captures the file's name.
 */
function localFiles(dir: string, url: RegExp, type: string): Plugin {
  return {
    name: `local-files:${url.source}`,
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = req.url?.match(url)?.[1],
          file = name && path.join(dir, name);
        if (!file || !fs.existsSync(file)) return next();
        res.setHeader("Content-Type", type);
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
      localFiles(
        env.LOCAL_MODELS_DIR || path.join(__dirname, "local-models"),
        /\/models\/([\w.-]+\.glb)(?:[?#]|$)/,
        "model/gltf-binary",
      ),
      // the phone's effects kit, until it is on S3
      localFiles(
        env.LOCAL_MODELS_DIR || path.join(__dirname, "local-models"),
        /\/s3-assets\/(kit-[\w-]+-low\.glb)(?:[?#]|$)/,
        "model/gltf-binary",
      ),
      localFiles(
        path.join(__dirname, "static", "audio"),
        /\/s3-audio\/((?:fx|music)-[\w-]+\.ogg)(?:[?#]|$)/,
        "audio/ogg",
      ),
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
