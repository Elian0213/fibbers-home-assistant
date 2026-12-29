// Where the files beside the bundle are here. Before the bundle: it adds the fonts when it loads.
// The built Storybook has them next to its pages. The test runner serves no static files, so there
// Vite gives the address.
import font from "../../dist/geist.woff2?url";

window.FIBBERS_ICONS_URL = new URL(
  "icons.full.json",
  new URL(import.meta.env.DEV ? font : "./", window.location.href),
).href;
