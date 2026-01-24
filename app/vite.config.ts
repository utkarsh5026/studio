import path from "path";
import { defineConfig, Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { exec } from "child_process";

function wasmHotReload(): Plugin {
  let building = false;

  return {
    name: "wasm-hot-reload",
    configureServer(server) {
      const rustSrcDir = path.resolve(__dirname, "../rust/src");

      server.watcher.add(rustSrcDir);

      server.watcher.on("change", (changedPath) => {
        if (!changedPath.endsWith(".rs")) return;
        if (building) return;

        building = true;
        server.config.logger.info(`Rust file changed: ${changedPath}`, {
          timestamp: true,
        });
        server.config.logger.info("Rebuilding WASM...", { timestamp: true });

        exec(
          "wasm-pack build --target web --out-dir ../rust/pkg --dev",
          { cwd: path.resolve(__dirname, "../rust") },
          (error, stdout, stderr) => {
            building = false;
            if (error) {
              server.config.logger.error(`WASM build failed:\n${stderr}`);
              return;
            }
            server.config.logger.info("WASM rebuild complete", {
              timestamp: true,
            });
            server.ws.send({ type: "full-reload" });
          }
        );
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  base: "/studio/",
  plugins: [react(), wasmHotReload()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
    fs: {
      allow: [".."],
    },
    watch: {
      usePolling: true,
    },
  },
  optimizeDeps: {
    exclude: ["../../rust/pkg"],
  },
});
