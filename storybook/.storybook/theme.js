import { create } from "storybook/theming";
import logo from "./assets/fibbers-logo.svg";

// Fibbers' look applied to the Storybook chrome + docs.
export default create({
  base: "dark",

  brandTitle: "Fibbers",
  brandUrl: "https://github.com/Elian0213/fibbers-home-assistant",
  brandImage: logo,
  brandTarget: "_blank",

  colorPrimary: "#7fe3b4",
  colorSecondary: "#7fe3b4",

  // app chrome
  appBg: "#0d1412",
  appContentBg: "#0d1412",
  appPreviewBg: "#0d1412",
  appBorderColor: "#22302c",
  appBorderRadius: 3,

  // text
  textColor: "#eaf3ee",
  textInverseColor: "#0d1412",
  textMutedColor: "#a3b5ad",

  // toolbar / sidebar
  barBg: "#141d1a",
  barTextColor: "#a3b5ad",
  barSelectedColor: "#7fe3b4",
  barHoverColor: "#7fe3b4",

  // form inputs
  inputBg: "#1c2825",
  inputBorder: "#22302c",
  inputTextColor: "#eaf3ee",
  inputBorderRadius: 3,

  fontBase: "Geist, system-ui, sans-serif",
  fontCode: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
});
