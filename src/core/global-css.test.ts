import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

import { THEME_VARS } from "./global-css";

test("the theme file has the values of the global palette", () => {
  const yaml = readFileSync("themes/fibbers.yaml", "utf8");
  const found = Object.fromEntries(
    [...yaml.matchAll(/^ {2}([\w-]+): "(.*)"$/gm)].map(([, name, value]) => [
      `--${name}`,
      value,
    ]),
  );
  expect(found).toEqual(THEME_VARS);
});
