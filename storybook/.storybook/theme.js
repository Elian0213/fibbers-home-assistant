import { create } from "storybook/theming";
import { T } from "../../src/generated/tokens.gen.js";
import logo from "./assets/fibbers-logo.svg";

// Fibbers' look applied to the Storybook chrome + docs.
export default create({
  base: "dark",

  brandTitle: "Fibbers",
  brandUrl: "https://github.com/Elian0213/fibbers-home-assistant",
  brandImage: logo,
  brandTarget: "_blank",

  colorPrimary: T.mint,
  colorSecondary: T.mint,

  // app chrome
  appBg: T.bg,
  appContentBg: T.bg,
  appPreviewBg: T.bg,
  appBorderColor: T.line,
  appBorderRadius: 3,

  // text
  textColor: T.ink,
  textInverseColor: T.bg,
  textMutedColor: T.muted,

  // toolbar / sidebar
  barBg: T.card,
  barTextColor: T.muted,
  barSelectedColor: T.mint,
  barHoverColor: T.mint,

  // form inputs
  inputBg: T.card2,
  inputBorder: T.line,
  inputTextColor: T.ink,
  inputBorderRadius: 3,

  fontBase: "Geist, system-ui, sans-serif",
  fontCode: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
});
