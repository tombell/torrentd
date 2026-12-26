import preact from "@preact/preset-vite";
import { defineConfig } from "vite";

// The daemon that `pnpm dev` talks to.
const daemon = process.env.TORRENTD_URL ?? "http://127.0.0.1:9191";

export default defineConfig({
  plugins: [preact()],
  // The daemon serves exactly three files, built into it by scripts/embed.sh.
  build: {
    assetsInlineLimit: 0,
    modulePreload: false,
    rollupOptions: {
      output: {
        codeSplitting: false,
        entryFileNames: "app.js",
        assetFileNames: "style[extname]",
      },
    },
  },
  server: {
    // It refuses requests whose origin isn't its own address.
    proxy: { "/api": { target: daemon, changeOrigin: true, headers: { origin: daemon } } },
  },
});
