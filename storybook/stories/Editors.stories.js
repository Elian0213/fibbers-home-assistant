import { expect } from "storybook/test";

import { HASS } from "../src/hass.js";

export default {
  title: "Getting Started/Editors",
  parameters: { layout: "fullscreen" },
};

/** The visual editor of every card in the picker, filled with its stub config —
 * each card can be set up from Home Assistant's GUI. (A stand-in lists the
 * fields; Home Assistant renders the real widgets.) */
export const AllCards = {
  render: (_args, ctx) => {
    const light = ctx.globals.theme === "light";
    const wrap = document.createElement("div");
    wrap.style.cssText = `display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px;padding:16px;background:${light ? "#EEF1F0" : "#111516"};color:${light ? "#14201A" : "#EDF1F1"}`;
    const ids = Object.keys(HASS.states);
    (window.customCards || [])
      .filter((c) => c.type.startsWith("fibbers-"))
      .forEach((c) => {
        const cls = customElements.get(c.type);
        const box = document.createElement("section");
        box.style.cssText = `border:1px solid ${light ? "#DFE4E1" : "#333E41"};border-radius:12px;padding:12px`;
        const h = document.createElement("h3");
        h.textContent = c.name;
        h.style.cssText = "margin:0 0 6px;font:600 13px system-ui";
        box.appendChild(h);
        try {
          const editor = cls.getConfigElement();
          editor.hass = HASS;
          editor.setConfig(cls.getStubConfig(HASS, ids, ids));
          box.appendChild(editor);
        } catch (e) {
          box.append(`no editor: ${e.message}`);
        }
        wrap.appendChild(box);
      });
    return wrap;
  },
};

/** Picked in a home without entities, a card still starts: its own stub config is valid. */
export const EmptyHome = {
  tags: ["!autodocs"],
  render: () => document.createElement("div"),
  play: () => {
    const refused = (window.customCards || [])
      .filter((c) => c.type.startsWith("fibbers-"))
      .flatMap(({ type }) => {
        const stub = customElements.get(type).getStubConfig(HASS, [], []);
        try {
          document.createElement(type).setConfig(stub);
          return [];
        } catch (e) {
          return [e.message];
        }
      });
    expect(refused).toEqual([]);
  },
};
