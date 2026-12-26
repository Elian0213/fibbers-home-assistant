import { css, html, LitElement } from "lit";
import {
  frameStyles,
  openWindow,
  windowFrame,
} from "../../src/foundation/window.ts";
import { row } from "../../src/foundation/row.ts";
import { type } from "../../src/foundation/type.ts";
import { navigate } from "../../src/shared/util.ts";
import { ThemeController } from "../../src/shared/theme-host.ts";
import { twSheet } from "../../src/shared/tw.ts";
import "./foundation-room.js";
import { HASS } from "./hass.js";
import { previewLanguage } from "./story.js";

const TEXTS = {
  en: {
    open: ["Short", "Long", "With a slider", "With a button", "Long title"],
    inside: ["20.4° inside", "Kitchen, 1 minute ago"],
    measured: [
      ["Lowest", "17.5°"],
      ["Highest", "20.7°"],
    ],
    radio: ["18 radio stations", "Radio One is playing", "Station"],
    house: ["€7,450 for our house", "of €12,000"],
    toGo: ["To go", "€4,550"],
    plan: "Open the plan",
    washer: [
      "The washing machine in the utility room hasn't answered since this morning",
      "Ask Home Assistant to look again, or open the device",
    ],
    signal: ["Signal", "0%"],
    room: "Living room",
    lampsOn: (n) => `${n} of 3 lamps on`,
    allOff: "Turn all off",
  },
  nl: {
    open: ["Kort", "Lang", "Met een schuifbalk", "Met een knop", "Lange titel"],
    inside: ["20,4° binnen", "Kitchen, 1 minuut geleden"],
    measured: [
      ["Laagste", "17,5°"],
      ["Hoogste", "20,7°"],
    ],
    radio: ["18 radiozenders", "Radio One speelt nu", "Zender"],
    house: ["€ 7.450 voor ons huis", "van € 12.000"],
    toGo: ["Nog te gaan", "€ 4.550"],
    plan: "Open het plan",
    washer: [
      "De temperatuursensor van de badkamerverwarming reageert sinds vanochtend niet meer",
      "Laat Home Assistant opnieuw zoeken, of open het apparaat",
    ],
    signal: ["Signaal", "0%"],
    room: "Living room",
    lampsOn: (n) => `${n} van 3 lampen aan`,
    allOff: "Alles uit",
  },
};

const texts = () => TEXTS[previewLanguage()] ?? TEXTS.en;

// In a window the rows have no card around them.
const list = (found) =>
  html`<ul>
    ${found.map(row)}
  </ul>`;
const values = (found) => list(found.map(([name, value]) => ({ name, value })));

// Another address of this same page, so it can be loaded again.
const PLAN = () => `${window.location.pathname}${window.location.search}#plan`;

const button = (label, onTap = () => {}) =>
  html`<button
    type="button"
    @click=${onTap}
    class=${type.name}
    style="min-height:48px;width:100%;padding:0 16px;border:1px solid var(--color-line);border-radius:14px;background:var(--color-card2);color:var(--color-ink);cursor:pointer"
  >
    ${label}
  </button>`;

/** What each example shows, in the language of the toolbar. */
function specs(hass) {
  const t = texts();
  const [stations, playing, station] = t.radio;
  return [
    {
      heading: t.inside[0],
      line: t.inside[1],
      content: values(t.measured),
    },
    {
      heading: stations,
      line: playing,
      content: list(
        Array.from({ length: 18 }, (_, i) => {
          const name = `${station} ${i + 1}`;
          const onOpen = () =>
            openWindow({ heading: name, content: values([t.signal]), hass });
          return { name, onOpen };
        }),
      ),
    },
    {
      heading: t.room,
      line: t.lampsOn(2),
      content: html`<room-example .hass=${hass}></room-example>`,
      footer: button(t.allOff),
    },
    {
      heading: t.house[0],
      line: t.house[1],
      content: html`${values([t.toGo])}
        <a
          href=${PLAN()}
          class=${type.name}
          style="display:flex;align-items:center;min-height:48px;color:var(--color-accenttx)"
          >${t.plan}</a
        >`,
      footer: button(t.plan, () => navigate(PLAN())),
    },
    {
      heading: t.washer[0],
      line: t.washer[1],
      content: values([t.signal]),
    },
  ].map((spec, n) => ({ ...spec, label: t.open[n], hass }));
}

/** The frame in the page, for a picture; the real one lies over it. */
class WindowPicture extends LitElement {
  static properties = { spec: { attribute: false } };

  static styles = [
    twSheet,
    frameStyles,
    css`
      :host {
        display: block;
        color: var(--color-ink);
      }
      .panel {
        max-width: 460px;
      }
    `,
  ];

  constructor() {
    super();
    this.addController(new ThemeController(this));
  }

  get hass() {
    return this.spec?.hass;
  }

  render() {
    return html`<div class="panel">
      ${windowFrame(this.spec, { close: () => {} })}
    </div>`;
  }
}
if (!customElements.get("window-picture"))
  customElements.define("window-picture", WindowPicture);

/** The buttons that open each window, and each of them drawn in the page. */
// eslint-disable-next-line import-x/prefer-default-export -- the page imports it by name
export function windowExamples(dark = true) {
  const hass = {
    ...HASS,
    locale: { language: previewLanguage() },
    themes: { darkMode: dark },
  };
  const all = specs(hass);
  return html`<div style="display:grid;gap:12px">
    <div
      style="display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(140px,1fr))"
    >
      ${all.map(
        ({ label, ...spec }) =>
          html`<button
            type="button"
            data-window=${label}
            class=${type.name}
            style="min-height:48px;padding:0 16px;border:1px solid var(--color-muted);border-radius:14px;cursor:pointer"
            @click=${() => openWindow(spec)}
          >
            ${label}
          </button>`,
      )}
    </div>
    ${all.map((spec) => html`<window-picture .spec=${spec}></window-picture>`)}
  </div>`;
}
