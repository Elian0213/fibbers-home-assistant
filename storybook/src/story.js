/* The heart of the showcase: one `config` object drives BOTH the live card and
 * the YAML shown in the "Show code" / Docs panel — so they can never drift.
 *
 *   export const Lit = story({ type: "custom:fibbers-room", name: "Woonkamer", ... });
 */
import yaml from "js-yaml";
import { HASS, onLiveUpdate } from "./hass.js";

const tagOf = (type) => String(type || "").replace(/^custom:/, "");

// The light/dark toolbar toggle (see .storybook/preview.js) flips this before a
// story renders; renderCard seeds the mock hass's `themes.darkMode` from it so
// each card's ThemeController switches the palette exactly as it would in HA.
let previewDark = true;

/** Set by the theme toolbar decorator before each render. */
export function setPreviewDark(dark) {
  previewDark = dark;
}

// The language toolbar (see .storybook/preview.js) sets this before a story
// renders; snapshot seeds the mock hass's `language` / `locale.language` from it,
// so each card's i18n (`t` / `langOf`) resolves exactly as it would from a real
// Home Assistant account language. English is the default.
let previewLang = "en";

/** Set by the language toolbar decorator before each render. */
export function setPreviewLang(lang) {
  previewLang = lang || "en";
}

/** The language the stories render in, for data that comes translated. */
export const previewLanguage = () => previewLang;

/** Page/ground colours for a composed page story that paints its own column.
 *  Reads the theme toolbar value off the story context so Pages/* follow it too. */
export function pageColors(ctx) {
  const light = ctx && ctx.globals && ctx.globals.theme === "light";
  return light
    ? { bg: "#EEF1F0", ink: "#14201A" }
    : { bg: "#111516", ink: "#EDF1F1" };
}

const liveCards = new Set();

/** A fresh hass referencing the (mutable) mock states, with the toolbar's
 *  dark/light applied. A new object each call so Lit re-renders. */
function snapshot(base) {
  return {
    ...base,
    language: previewLang,
    locale: { ...(base && base.locale), language: previewLang },
    themes: { ...(base && base.themes), darkMode: previewDark },
  };
}

// A stubbed service call mutates the shared mock states and notifies here; re-push
// a fresh hass to every still-connected card so the change is visible on screen.
onLiveUpdate(() => {
  for (const entry of liveCards) {
    if (entry.el.isConnected) entry.el.hass = snapshot(entry.base);
    else liveCards.delete(entry);
  }
});

export function renderCard(config, hass = HASS) {
  const el = document.createElement(tagOf(config.type));
  el.setConfig(JSON.parse(JSON.stringify(config)));
  // As a sections view does; a card must not use this name for itself.
  el.layout = "grid";
  el.hass = snapshot(hass);
  liveCards.add({ el, base: hass });
  return el;
}

const toYaml = (config) =>
  yaml.dump(config, {
    indent: 2,
    lineWidth: -1,
    quotingType: '"',
    noRefs: true,
  });

/**
 * A play function that looks for English text. A Dutch run leaves it out: it
 * only renders the story and checks the accessibility.
 */
export const inEnglish = (play) =>
  play && import.meta.env.STORYBOOK_LANG !== "nl" ? { play } : {};

/** Build a story: renders the card, and shows its YAML config in Docs.
 *  `opts.play` runs after it renders (a test in the vitest run);
 *  `opts.width` renders it in a column that many pixels wide;
 *  `opts.sheet` gives that column the padding of a window. */
export function story(config, opts = {}) {
  return {
    render: () => {
      const card = renderCard(config, opts.hass);
      if (!opts.width) return card;
      // A column as narrow as Home Assistant's narrowest section.
      const column = document.createElement("div");
      column.style.cssText = `box-sizing:border-box;width:${opts.width}px;${
        opts.sheet ? "padding:0 16px" : ""
      }`;
      column.append(card);
      return column;
    },
    ...inEnglish(opts.play),
    parameters: {
      docs: { source: { code: toYaml(config), language: "yaml" } },
      ...(opts.parameters || {}),
    },
  };
}

/**
 * Stories whose card still has faded text or a small button: the
 * accessibility test reports them without failing.
 */
export const a11yTodo = (...stories) =>
  stories.forEach((s) => {
    s.parameters = { ...s.parameters, a11y: { test: "todo" } };
  });
