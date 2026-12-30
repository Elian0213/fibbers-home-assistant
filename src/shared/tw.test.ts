import { expect, test } from "bun:test";

import { TW_CSS } from "../generated/tailwind.gen.js";
import { T } from "../generated/tokens.gen.js";

test("every color is in the stylesheet, also one that no class uses", () => {
  const css = TW_CSS as string;
  const gone = Object.keys(T).filter(
    (name) => !css.includes(`--color-${name}:`),
  );
  expect(gone).toEqual([]);
});
