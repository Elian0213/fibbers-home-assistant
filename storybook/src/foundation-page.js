/* The shared parts on one page, drawn in a shadow root as in a card. */
import { css, html, LitElement } from "lit";

import { rows } from "../../src/foundation/row.ts";
import { SlideBar, slider } from "../../src/foundation/slider.ts";
import { noAnswer, onOff, Toggle } from "../../src/foundation/switch.ts";
import { type } from "../../src/foundation/type.ts";
import { ThemeController } from "../../src/shared/theme-host.ts";
import { twSheet } from "../../src/shared/tw.ts";
import { windowExamples } from "./foundation-window.js";

const TEXTS = {
  en: {
    scale: "Type scale",
    sizes: {
      caption: "Labels along a graph",
      small: "2 of 3 lamps on",
      body: "Living room",
      heading: "Moods",
      title: "Good evening",
      figure: "20.4°",
    },
    switches: "Switch",
    off: "Off",
    on: "On",
    dead: "Doesn't answer",
    focus: "Focus",
    sliders: "Slider",
    brightness: "Brightness",
    heat: "Heating",
    degrees: "20.5 °C",
    row: "Row",
    kitchen: "Kitchen",
    living: "Living room",
    bedroom: "Bedroom",
    offline: "Offline",
    home: "Home",
    inside: "Inside",
    automations: "Automations",
    isOff: "1 is off",
    lamps: "2 of 3 on",
    hall: "Hall",
    long: "Lamp behind the curtain in the guest room upstairs",
    longSecond: "Turns on when you walk in, and off after ten minutes",
    window: "Window",
  },
  nl: {
    scale: "Lettergroottes",
    sizes: {
      caption: "Woorden langs een grafiek",
      small: "2 van 3 lampen aan",
      body: "Living room",
      heading: "Sferen",
      title: "Goedenavond",
      figure: "20,4°",
    },
    switches: "Schakelaar",
    off: "Uit",
    on: "Aan",
    dead: "Reageert niet",
    focus: "Focus",
    sliders: "Schuifbalk",
    brightness: "Helderheid",
    heat: "Verwarming",
    degrees: "20,5 °C",
    row: "Rij",
    kitchen: "Kitchen",
    living: "Living room",
    bedroom: "Bedroom",
    offline: "Offline",
    home: "Thuis",
    inside: "Binnen",
    automations: "Automatiseringen",
    isOff: "1 staat uit",
    lamps: "2 van 3 aan",
    hall: "Hall",
    long: "Vensterbankverlichting achter het verduisteringsgordijn boven",
    longSecond:
      "Gaat aan als je binnenkomt, en tien minuten na de laatste beweging weer uit",
    window: "Venster",
  },
};

const SIZES = [
  ["caption", "12 px", type.caption],
  ["small", "14 px", type.small],
  ["body", "16 px", type.name],
  ["heading", "18 px, 20 on a desktop", type.heading],
  ["title", "24 px", type.title],
  ["figure", "26 px, 30 on a desktop", type.figure],
];

const heading = (text) => html`<h2 class=${type.heading}>${text}</h2>`;

const scale = (t) =>
  html`<section>
    ${heading(t.scale)}
    <dl class="card">
      ${SIZES.map(
        ([name, px, cls]) =>
          html`<div class="line">
            <dd class=${cls}>${t.sizes[name]}</dd>
            <dt class=${type.caption}>${name}, ${px}</dt>
          </div>`,
      )}
    </dl>
  </section>`;

/** A page of the parts; `lang` is the language of its texts. */
class FoundationPage extends LitElement {
  // Tailwind only has the classes that are used in src, so the page's own layout is plain CSS.
  static styles = [
    twSheet,
    css`
      :host {
        display: block;
        box-sizing: border-box;
        max-width: 1030px;
        margin: 0 auto;
        padding: 16px 8px;
        color: var(--color-ink);
      }
      .columns,
      .column,
      .card {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 24px;
        align-items: start;
      }
      .card {
        gap: 12px;
        padding: 16px;
        background: var(--color-card);
        border: 1px solid var(--color-line);
        border-radius: 20px;
      }
      h2 {
        padding: 0 4px 8px;
      }
      .line {
        display: flex;
        gap: 12px;
        align-items: center;
        justify-content: space-between;
      }
      dt {
        flex: none;
        max-width: 50%;
        color: var(--color-ink2);
        text-align: right;
      }
      @media (min-width: 900px) {
        .columns {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
    `,
  ];

  static properties = {
    hass: { attribute: false },
    lang: { reflect: true },
    lights: { state: true },
  };

  constructor() {
    super();
    this.lang = "en";
    this.theme = new ThemeController(this);
    this.lights = {
      hall: false,
      kitchen: true,
      living: true,
      dead: false,
      focus: true,
      long: false,
    };
    this.toggles = Object.fromEntries(
      Object.keys(this.lights).map((name) => [name, this.lamp(name)]),
    );
    this.levels = [100, 57, 25, 24, 10, 0].map((start) => this.bar(start));
    this.heat = this.bar(20.5, { min: 16, max: 24, step: 0.5 });
  }

  bar(start, range) {
    let now = start;
    return new SlideBar(this, {
      range: range && (() => range),
      current: () => now,
      commit: (value) => {
        now = value;
        this.dispatchEvent(new CustomEvent("sent", { detail: value }));
      },
    });
  }

  /** The switch of one lamp; `dead` never answers. */
  lamp(name) {
    const label = () => (TEXTS[this.lang] ?? TEXTS.en)[name];
    return new Toggle(this, {
      name: label,
      current: () => this.lights[name],
      set: (on) => {
        this.dispatchEvent(new CustomEvent("asked", { detail: name }));
        if (name !== "dead") this.lights = { ...this.lights, [name]: on };
      },
      failed: () => noAnswer(this.hass, label()),
    });
  }

  switches(t) {
    const line = (label, part) =>
      html`<div class="line">
        <span class=${type.body}>${label}</span>${part}
      </div>`;
    const { hall, kitchen } = this.lights;
    return html`<section>
      ${heading(t.switches)}
      <div class="card">
        ${line(hall ? t.on : t.off, onOff(this.toggles.hall))}
        ${line(kitchen ? t.on : t.off, onOff(this.toggles.kitchen))}
        ${line(t.dead, onOff(this.toggles.dead))}
        <div id="focus-switch">${line(t.focus, onOff(this.toggles.focus))}</div>
      </div>
    </section>`;
  }

  sliders(t) {
    return html`<section>
      ${heading(t.sliders)}
      <div class="card">
        ${this.levels.map((bar, n) =>
          slider({ bar, label: `${t.brightness} ${n + 1}` }),
        )}
        ${slider({
          bar: this.heat,
          label: t.heat,
          text: `${this.heat.value.toFixed(1).replace(".", this.lang === "nl" ? "," : ".")} °C`,
        })}
      </div>
    </section>`;
  }

  rows(t) {
    const { living, hall } = this.lights;
    const open = (name) => () =>
      this.dispatchEvent(new CustomEvent("opened", { detail: name }));
    return html`<section>
      ${heading(t.row)}
      ${rows([
        { letter: "R", name: "Robin", second: t.home },
        {
          icon: "solar:thermometer-bold-duotone",
          name: t.inside,
          second: t.kitchen,
          value: t.sizes.figure,
          onOpen: open("inside"),
        },
        {
          icon: "solar:bolt-circle-bold-duotone",
          name: t.automations,
          second: t.isOff,
          value: "25",
          onOpen: open("automations"),
        },
        {
          icon: "solar:lightbulb-bold-duotone",
          lit: living,
          name: t.living,
          second: living ? t.lamps : t.off,
          onOpen: open("living"),
          control: onOff(this.toggles.living),
        },
        {
          icon: "solar:lightbulb-bold-duotone",
          lit: hall,
          name: t.hall,
          second: hall ? t.on : t.off,
          control: onOff(this.toggles.hall),
        },
        {
          icon: "solar:bed-bold-duotone",
          name: t.bedroom,
          offline: t.offline,
          onOpen: open("bedroom"),
        },
        {
          icon: "solar:lightbulb-bold-duotone",
          name: t.long,
          second: t.longSecond,
          onOpen: open("long"),
          control: onOff(this.toggles.long),
        },
      ])}
    </section>`;
  }

  render() {
    const t = TEXTS[this.lang] ?? TEXTS.en;
    return html`<div class="columns">
      <div class="column">
        ${scale(t)} ${this.switches(t)} ${this.sliders(t)}
      </div>
      <div class="column">
        ${this.rows(t)}
        <section>
          ${heading(t.window)} ${windowExamples(this.hass.themes.darkMode)}
        </section>
      </div>
    </div>`;
  }
}

customElements.define("foundation-page", FoundationPage);
