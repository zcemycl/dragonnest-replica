// TEMP (testing only, delete after): serve the freshly exported cleric.glb instead of the S3 copy.
import fs from "node:fs";
import { defineConfig, mergeConfig, type ConfigEnv } from "vite";
import base from "./vite.config";
const DIR =
  "/tmp/claude-1000/-home-leoleung-proj-personal-dragonnest-replica/9854a314-d9a7-4473-819d-3cb85f3e751e/scratchpad/models";
export default defineConfig((env: ConfigEnv) =>
  mergeConfig((base as (e: ConfigEnv) => object)(env), {
    plugins: [
      {
        name: "local-models",
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const m = req.url?.match(/^\/models\/([\w.-]+\.glb)/);
            const f = m && `${DIR}/${m[1]}`;
            if (!f || !fs.existsSync(f)) return next();
            res.setHeader("Content-Type", "model/gltf-binary");
            fs.createReadStream(f).pipe(res);
          });
        },
      },
    ],
  }),
);
