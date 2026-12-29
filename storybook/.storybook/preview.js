import "../src/files-url.js"; // first
import "../src/stubs.js"; // ha-icon + loadCardHelpers stubs, then loads the real bundle
import "./home-assistant.css";
import theme from "./theme.js";
import { setPreviewLang } from "../src/story.js";

/** @type {import('@storybook/web-components-vite').Preview} */
const preview = {
  parameters: {
    // The Vitest addon runs axe on every story and fails the run on violations.
    a11y: {
      test: "error",
      options: {
        runOnly: [
          "wcag2a",
          "wcag2aa",
          "wcag21a",
          "wcag21aa",
          "wcag22aa",
          "best-practice",
        ],
        // Experimental in axe, so no tag above includes it.
        rules: { "label-content-name-mismatch": { enabled: true } },
      },
    },
    layout: "centered",
    // stories are config-driven (each is a fixed YAML), so there are no args/controls
    controls: { hideNoControlsWarning: true },
    docs: { toc: true, theme, source: { language: "yaml" } },
    options: {
      storySort: {
        // Docs first, then the cards grouped into five functional categories,
        // then the composed page examples. The nested arrays set the order of the
        // sub-categories and of the cards within each.
        order: [
          "Introduction",
          "Getting Started",
          ["Installation", "Usage", "Theming", "Editors"],
          "Cards",
          [
            "Shell & Navigation",
            ["Nav", "Back", "Section", "Sheet", "Collapse", "Greeting"],
            "Rooms, Lights & Scenes",
            [
              "Room",
              "Light Group",
              "Light Row",
              "Light Detail",
              "Scene",
              "Chips",
            ],
            "Status & Data",
            [
              "Alert",
              "Stat",
              "Graph",
              "Entities",
              "Presence",
              "Backup",
              "Weather",
              "Sysmon",
            ],
            "Devices & Media",
            ["Media", "Remote", "Climate"],
            "Inputs & Controls",
            ["Number", "Select", "Toggle", "Datetime", "Scheduler", "Alarm"],
            "Finance",
          ],
          "Pages",
          ["Dashboard", "Gallery", "Finance"],
        ],
      },
    },
  },

  globalTypes: {
    // Language selector. At runtime cards follow the Home Assistant account
    // language; here the toolbar seeds the mock hass's language (setPreviewLang,
    // consumed by src/story.js) so every card renders through the real i18n path.
    language: {
      description: "Card language (follows Home Assistant at runtime)",
      toolbar: {
        title: "Language",
        icon: "globe",
        items: [
          { value: "en", title: "English" },
          { value: "nl", title: "Nederlands" },
        ],
        dynamicTitle: true,
      },
    },
    // Card width: a phone column, or a desktop panel so container-query layouts
    // (the room colour picker's two columns, the finance page grid) show.
    frame: {
      description: "Card width",
      toolbar: {
        title: "Frame",
        icon: "mobile",
        items: [
          { value: "phone", title: "Phone (360px)", icon: "mobile" },
          { value: "desktop", title: "Desktop (1100px)", icon: "browser" },
        ],
        dynamicTitle: true,
      },
    },
  },

  // A story measures its texts, so in the fonts of the cards. One that isn't there fails the story.
  loaders: [
    async () => {
      const fonts = await Promise.all(
        ["Geist", "Jersey 20"].map((font) =>
          document.fonts.load(`16px "${font}"`),
        ),
      );
      if (fonts.some((faces) => !faces.length))
        throw new Error("The fonts of the cards aren't loaded");
      return {};
    },
  ],

  decorators: [
    (story, ctx) => {
      setPreviewLang(ctx.globals.language); // before the story renders

      // The Nav bar and the Sheet render into document.body (pinned to the iframe
      // viewport), and the Pages/* composed views want the full canvas too.
      // Everything else renders inline in a centered phone-screen panel. Match the
      // card segment (title ends with /Nav or /Sheet) so the "Shell & Navigation"
      // group name isn't mistaken for the Nav card.
      const title = ctx.title || "";
      const bodyRendered =
        /\/(Nav|Sheet)$/.test(title) || /^Pages(\/|$)/i.test(title);

      // clear a stale hash so a sheet from a previous story closes
      if (!/\/Sheet$/.test(title) && window.location.hash) {
        window.location.hash = "";
      }

      const wrap = document.createElement("div");
      if (bodyRendered) {
        wrap.style.cssText = `width:100%;min-height:100dvh`;
      } else {
        const width =
          ctx.parameters.frameWidth ||
          (ctx.globals.frame === "desktop" ? "1100px" : "360px");
        wrap.style.cssText = `width:${width};max-width:100%;margin:0 auto;padding:14px`;
      }
      const node = story();
      if (node) wrap.appendChild(node);
      return wrap;
    },
  ],

  initialGlobals: {
    // STORYBOOK_LANG=nl checks the accessibility in Dutch.
    language: import.meta.env.STORYBOOK_LANG === "nl" ? "nl" : "en",
    frame: "phone",
  },
};

export default preview;
