/* The shared parts on one page, drawn in a shadow root as in a card. */
import { css, html, LitElement } from "lit";

import { money } from "../../src/cards/finance/lib/money.ts";
import { answer, part } from "../../src/foundation/answer.ts";
import { AskFirst } from "../../src/foundation/ask.ts";
import {
  bar,
  barChart,
  blocks,
  dotBar,
  dots,
  legend,
  lineChart,
  ring,
  stack,
} from "../../src/foundation/bars.ts";
import { button, choice } from "../../src/foundation/button.ts";
import { dayMark, mark } from "../../src/foundation/mark.ts";
import { line, row, rows, surface } from "../../src/foundation/row.ts";
import { SlideBar, slider } from "../../src/foundation/slider.ts";
import { missing, status } from "../../src/foundation/status.ts";
import { stepper } from "../../src/foundation/stepper.ts";
import { noAnswer, onOff, Toggle } from "../../src/foundation/switch.ts";
import { type } from "../../src/foundation/type.ts";
import { sparklinePaths } from "../../src/shared/history.ts";
import { twSheet } from "../../src/shared/tw.ts";
import { windowExamples } from "./parts-window.js";

const NAMES = {
  hall: "Hall",
  kitchen: "Kitchen",
  living: "Living room",
  dead: "Doesn't answer",
  focus: "Focus",
  long: "Lamp behind the curtain in the guest room upstairs",
};

const SIZES = [
  ["title", "24 / 30, title of a page", "Good evening"],
  ["heading", "18 / 24, title of a card", "Moods"],
  ["name", "16 / 22, name in a row", "Living room"],
  ["body", "16 / 23, text", "Everything below is already taken off."],
  ["button", "15 / 20, button", "Calculate a spend"],
  ["small", "14 / 20, second line", "2 of 3 lamps on"],
  ["caption", "12 / 16, along a graph", "24 hours ago"],
  ["figure", "26, number of a tile", "20.4°"],
  ["number", "60 / 52, number of a window", "€1,099"],
];

const COLORS =
  "bg card card2 track line ink muted mint mintbg mintsoft orange bar bar2 day dayover".split(
    " ",
  );

const BULB = "solar:lightbulb-bold-duotone";
const MONTHS = ["Sep", "Oct", "Nov", "Dec", "Jan", "Feb"];
const SPENT = [52, 124, 122, 165, 88, 136];
const DEGREES = [19, 18.2, 17.6, 17.5, 17.8, 18.4, 17.9, 20, 20.7, 20.7, 20.4];

const section = (title, ...content) =>
  html`<section>
    <h2 class=${type.small}>${title}</h2>
    <div class="stack">${content}</div>
  </section>`;

const look = () =>
  section(
    "Type and color",
    surface(
      html`<dl class="pad">
        ${SIZES.map(
          ([name, px, text]) =>
            html`<div class="line">
              <dd class=${type[name]}>${text}</dd>
              <dt class=${type.caption}>${px}</dt>
            </div>`,
        )}
      </dl>`,
    ),
    html`<div class="colors ${type.caption}">
      ${COLORS.map(
        (name) =>
          html`<div>
            <span style="background:var(--color-${name})"></span>${name}
          </div>`,
      )}
    </div>`,
  );

const shapes = () => {
  const plan = [
    ...Array(25).fill("ink"),
    "soft",
    ...Array(12).fill("bar2"),
    ...Array(2).fill("mint"),
  ];
  return section(
    "Bars and charts",
    surface(
      html`<div class="pad">
        ${bar(0.8)} ${bar(0.8, "bar", { over: 0.15 })}
        ${bar(0.6, "orange", { at: 0.43, high: 12 })} ${dotBar(0.62, "ink")}
        ${dots([
          { share: 1099, fill: "bar" },
          { share: 350, fill: "ink" },
          { share: 757, fill: "mint" },
        ])}
        ${stack([
          { share: 1130, fill: "bar" },
          { share: 1357, fill: "ink" },
          { share: 928, fill: "bar2" },
          { share: 757, fill: "mint" },
        ])}
        ${blocks(25, 40)}
        <div class="rings">
          ${ring(plan, {
            size: 190,
            thick: 24,
            inside: html`<span class=${type.figure}>€7,450</span>`,
          })}
          ${ring([...Array(14).fill("ink"), ...Array(10).fill("orange")], {
            size: 92,
            thick: 13,
            inside: html`<b class=${type.heading}>€93</b>`,
          })}
        </div>
        ${barChart(
          SPENT.map((value, n) => ({
            label: MONTHS[n],
            value,
            text: `€${value}`,
            fill: value > 127 ? "orange" : "bar2",
            now: n === 5,
          })),
          { limit: 127 },
        )}
        ${legend("usual, €127")}
        ${lineChart(sparklinePaths(DEGREES, lineChart.width, 72), {
          high: 72,
        })}
        ${lineChart(sparklinePaths(DEGREES, lineChart.width, 72), {
          high: 72,
          fill: "ink",
          limit: 40,
        })}
      </div>`,
    ),
  );
};

/** Every shared part in its states. */
class PartsPage extends LitElement {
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
      .stack {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 20px;
        align-items: start;
      }
      .stack {
        gap: 8px;
      }
      h2 {
        padding-bottom: 8px;
        color: var(--color-muted);
      }
      .pad {
        display: grid;
        gap: 12px;
        padding: 12px 0;
      }
      .line {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        align-items: center;
        justify-content: space-between;
      }
      .rings {
        display: flex;
        flex-wrap: wrap;
        gap: 16px;
        align-items: center;
      }
      .colors {
        display: grid;
        grid-template-columns: repeat(5, 1fr);
        gap: 8px;
      }
      .colors span {
        display: block;
        height: 32px;
        border: 1px solid var(--color-track);
        border-radius: 3px;
      }
      dt {
        max-width: 100%;
        color: var(--color-muted);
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
    lights: { state: true },
    picked: { state: true },
    minutes: { state: true },
  };

  constructor() {
    super();
    this.picked = "Every day";
    this.minutes = 20;
    this.asking = new AskFirst(this);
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
    return new Toggle(this, {
      name: () => NAMES[name],
      current: () => this.lights[name],
      set: (on) => {
        this.dispatchEvent(new CustomEvent("asked", { detail: name }));
        if (name !== "dead") this.lights = { ...this.lights, [name]: on };
      },
      failed: () => noAnswer(this.hass, NAMES[name]),
    });
  }

  controls() {
    const pick = (label, icon) => ({
      label,
      icon,
      on: this.picked === label,
      onTap: () => {
        this.picked = label;
      },
    });
    const asks = this.asking.asks("all");
    return section(
      "Buttons",
      choice([pick("Every day"), pick("Workdays"), pick("Weekend")], {
        label: "Days",
      }),
      choice([
        pick("Bright", "solar:sun-2-bold-duotone"),
        pick("Romantic", "solar:heart-bold-duotone"),
        pick("Cozy fire", "solar:fire-bold-duotone"),
      ]),
      button("Warm", () => {}, {
        tall: true,
        icon: "solar:sunset-bold-duotone",
      }),
      button("Calculate a spend", () => {}, { tall: true, primary: true }),
      button("Save", () => {}, { primary: true, disabled: true }),
      surface(
        line({
          name: asks ? "Tap again to turn everything off" : "Everything off",
          icon: "solar:power-bold-duotone",
          tone: asks ? "text-orange" : undefined,
          second: "3 lamps, Apple TV, television, radio",
          arrow: false,
          onOpen: () =>
            this.asking.tap("all", () =>
              this.dispatchEvent(new CustomEvent("off")),
            ),
        }),
      ),
    );
  }

  switches() {
    const item = (label, name) =>
      html`<div class="line">
        <span class=${type.body}>${label}</span>${onOff(this.toggles[name])}
      </div>`;
    const { hall, kitchen } = this.lights;
    return section(
      "Switch",
      surface(
        html`<div class="pad">
          ${item(hall ? "On" : "Off", "hall")}
          ${item(kitchen ? "On" : "Off", "kitchen")}
          ${item("Doesn't answer", "dead")} ${item("Focus", "focus")}
        </div>`,
      ),
    );
  }

  sliders() {
    return section(
      "Slider and stepper",
      surface(
        html`<div class="pad">
          ${this.levels.map((level, n) =>
            slider({ bar: level, label: `Brightness ${n + 1}` }),
          )}
          ${slider({
            bar: this.heat,
            label: "Heating",
            text: `${this.heat.value.toFixed(1)} °C`,
            tall: true,
          })}
        </div>`,
      ),
      surface(
        line({
          name: "Sunrise takes",
          icon: "solar:hourglass-line-bold-duotone",
          control: stepper(this.hass, {
            name: "Sunrise takes",
            text: `${this.minutes} min`,
            atMin: this.minutes <= 5,
            less: () => {
              this.minutes -= 5;
            },
            more: () => {
              this.minutes += 5;
            },
          }),
        }),
      ),
    );
  }

  rows() {
    const { living, hall } = this.lights;
    const open = (name) => () =>
      this.dispatchEvent(new CustomEvent("opened", { detail: name }));
    const { hass } = this;
    return section(
      "Row",
      rows([
        { letter: "R", name: "Robin", value: "Home", quiet: true },
        {
          icon: "solar:thermometer-bold-duotone",
          name: "Inside",
          second: "Kitchen",
          value: "20.4°",
          onOpen: open("inside"),
        },
        {
          icon: BULB,
          lit: living,
          name: NAMES.living,
          second: living ? "2 of 3 on" : "Off",
          below: html`<span class="mt-1.5 block">${dotBar(0.8)}</span>`,
          onOpen: open("living"),
          control: onOff(this.toggles.living),
        },
        {
          icon: BULB,
          lit: hall,
          name: NAMES.hall,
          second: hall ? "On" : "Off",
          control: onOff(this.toggles.hall),
        },
        {
          icon: "solar:bed-bold-duotone",
          name: "Bedroom",
          offline: "Offline",
          onOpen: open("bedroom"),
        },
        {
          icon: BULB,
          name: NAMES.long,
          second: "Turns on when you walk in, and off after ten minutes",
          onOpen: open("long"),
          control: onOff(this.toggles.long),
        },
      ]),
      rows([
        {
          lead: mark({ glyph: "in", tone: "in" }),
          name: "Money in",
          value: money(hass, 87, "in"),
        },
        {
          lead: mark({ glyph: "out" }),
          name: "Money out",
          value: money(hass, 12345.67, "out"),
        },
        {
          lead: mark({ glyph: "saved", tone: "saved" }),
          name: "Savings",
          value: money(hass, 350, "saved"),
        },
        {
          lead: mark({ glyph: "moved" }),
          name: "Moved",
          value: money(hass, 200, "moved"),
        },
        {
          lead: dayMark("1", "Mar", true),
          name: "Blinkfone",
          second: "4 days late, Robin",
          value: money(hass, -24, "out"),
        },
      ]),
    );
  }

  states() {
    const { hass } = this;
    const again = () => this.dispatchEvent(new CustomEvent("again"));
    return section(
      "Status",
      status(hass, {
        kind: "bank",
        title: "The bank asks you to approve again",
        text: "Amounts stopped on 1 March",
        action: { label: "Approve at the bank", run: again },
      }),
      status(hass, { kind: "loading", rows: 2 }),
      status(hass, {
        kind: "error",
        title: "Could not load the payments",
        text: "The last amounts are from 08:12",
        action: { run: again },
      }),
      missing(hass, "light.bedrom", "entity", "Bedroom"),
      status(hass, {
        kind: "offline",
        title: "Bedroom lamp",
        text: "Since yesterday",
      }),
      status(hass, {
        kind: "empty",
        title: "No payments this pay period",
        text: "They show up the day after",
      }),
      status(hass, {
        kind: "good",
        title: "All good",
        text: "No lamps, batteries or updates to look at",
      }),
    );
  }

  render() {
    return html`<div class="columns">
      <div class="column">
        ${look()} ${this.controls()} ${this.switches()} ${this.sliders()}
      </div>
      <div class="column">
        ${this.rows()} ${this.states()} ${shapes()}
        ${section(
          "Window",
          answer("€136", "spent. That is €9 more than usual so far.", "over"),
          part("Where it went", "6 payments"),
          html`<ul>
            ${row({ name: "Noodle Bar", second: "3 payments" })}
          </ul>`,
          windowExamples(),
        )}
      </div>
    </div>`;
  }
}

customElements.define("parts-page", PartsPage);
