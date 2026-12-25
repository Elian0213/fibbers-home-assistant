import { fileURLToPath } from "node:url";

import remarkGfm from "remark-gfm";

/** @type {import('@storybook/web-components-vite').StorybookConfig} */
const config = {
  stories: ["../stories/**/*.mdx", "../stories/**/*.stories.js"],
  addons: [{
    name: "@storybook/addon-docs",
    options: {
      mdxPluginOptions: {
        mdxCompileOptions: { remarkPlugins: [remarkGfm] },
      },
    },
  }, "@storybook/addon-a11y", "@storybook/addon-vitest"],
  framework: { name: "@storybook/web-components-vite", options: {} },
  // The icons that aren't built in, as a HACS install serves them next to the cards.
  staticDirs: [{ from: "../../dist/icons.full.json", to: "/icons.full.json" }],
  async viteFinal(cfg) {
    // GitHub Pages serves this at a project subpath — use relative asset URLs.
    cfg.base = "./";
    // allow importing the built bundle from ../dist (outside the storybook root)
    cfg.server = cfg.server || {};
    cfg.server.fs = { ...(cfg.server.fs || {}), allow: [".", "..", "../.."] };
    // The Foundation page loads the shared parts from src.
    const src = (path) => fileURLToPath(new URL(`../../src${path}`, import.meta.url));
    cfg.resolve = {
      ...cfg.resolve,
      alias: { ...cfg.resolve?.alias, "@shared": src("/shared"), "@core": src("/core"), "@": src("") },
    };
    return cfg;
  },
};
export default config;
