import { defineConfig } from "vite";
import { globSync, readFileSync } from "node:fs";
export default defineConfig({
  worker: { format: "es" },
  build: {
    target: "es2022",
    rolldownOptions: {
      input: ["index.html", "watch.html", "markets.html", "openfour.html"],
    },
  },
  plugins: [
    {
      name: "fhe-assets",
      apply: "build",
      buildStart() {
        const base = "../../node_modules/@fhevm/sdk/_esm/wasm/";
        for (const file of globSync("**/*.wasm", { cwd: base }))
          this.emitFile({
            type: "asset",
            fileName: "assets/" + file,
            source: readFileSync(base + file),
          });
      },
    },
  ],
});
