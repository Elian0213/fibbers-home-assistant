import { readFileSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";

import { defineConfig, type Plugin } from "vite";

const pkg = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
) as { version: string };

const BANNER = `/*! Fibbers v${pkg.version} — GENERATED from src/ by 'bun run build'. Do not hand-edit. Fonts under the SIL Open Font License 1.1 (https://openfontlicense.org): Geist, Copyright 2024 The Geist Project Authors; Jersey 20, Copyright 2023 The Soft Type Project Authors. */`;

const alias = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/**
 * Prepend the banner in `generateBundle` — which runs AFTER esbuild's minifier
 * (a rollup `output.banner` or a `renderChunk` hook gets stripped by minify).
 */
const bannerPlugin = (): Plugin => ({
  name: "fibbers-banner",
  enforce: "post",
  generateBundle(_options, bundle) {
    this.emitFile({
      type: "asset",
      fileName: "geist.woff2",
      source: readFileSync(alias("./fonts/geist.woff2")),
    });
    for (const file of Object.values(bundle)) {
      if (file.type === "chunk" && file.fileName === "fibbers.js") {
        file.code = `${BANNER}\n${file.code}`;
      }
    }
  },
});

export default defineConfig(({ mode }) => {
  const dev = mode === "development";
  return {
    // Dev keeps the rollup banner below (no minify to strip it); prod re-adds it
    // post-minify via the plugin.
    plugins: dev ? [] : [bannerPlugin()],
    define: {
      // Lit reads process.env.NODE_ENV to gate dev-mode warnings; Vite doesn't
      // define it in lib builds.
      "process.env.NODE_ENV": JSON.stringify(dev ? "development" : "production"),
      // The one version source: package.json (src/index.ts reads it).
      __FIBBERS_VERSION__: JSON.stringify(pkg.version),
    },
    resolve: {
      alias: {
        "@shared": alias("./src/shared"),
        "@core": alias("./src/core"),
        "@cards": alias("./src/cards"),
        "@": alias("./src"),
      },
    },
    build: {
      target: "es2022",
      outDir: "dist",
      emptyOutDir: false, // dist also holds icons.full.json — don't wipe it
      minify: !dev,
      sourcemap: dev,
      lib: {
        entry: "src/index.ts",
        formats: ["iife"],
        name: "Fibbers",
        fileName: () => "fibbers.js",
      },
      rollupOptions: {
        // Bundle everything (lit, class-variance-authority, …) into one self-contained
        // IIFE — HACS serves a single file. Nothing is externalized.
        output: { banner: BANNER },
      },
    },
  };
});
