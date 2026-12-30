import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

const dir = dirname(fileURLToPath(import.meta.url));

// Vitest browser-mode config for the Storybook addon: every story runs as a
// Chromium test (a render smoke test) plus the addon-a11y axe gate. This replaces
// the old jest-based @storybook/test-runner, which is unfixable on Node 20/22 under
// Storybook 10 (storybook#36116) and is deprecated in favour of this addon.
export default defineConfig({
  plugins: [storybookTest({ configDir: join(dir, ".storybook") })],
  // Vite finds it at the lazy import in a file's first story, and holds it back until no other page
  // loads modules any more: with many files at once that took longer than a test may.
  optimizeDeps: { include: ["axe-core"] },
  test: {
    name: "storybook",
    browser: {
      enabled: true,
      // Without it axe measures a window halfway through its fade.
      provider: playwright({ contextOptions: { reducedMotion: "reduce" } }),
      headless: true,
      instances: [{ browser: "chromium" }],
    },
  },
});
