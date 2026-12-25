import { html, LitElement } from "lit";

import { row } from "../../src/foundation/row.ts";
import { SlideBar, slider } from "../../src/foundation/slider.ts";
import { noAnswer, onOff, Toggle } from "../../src/foundation/switch.ts";
import { openWindow } from "../../src/foundation/window.ts";
import { ThemeController } from "../../src/shared/theme-host.ts";
import { twSheet } from "../../src/shared/tw.ts";
import { previewLanguage } from "./story.js";

const TEXTS = {
  en: {
    lamps: ["Floor lamp", "TV strip", "Desk"],
    brightness: "Brightness",
    off: "Off",
  },
  nl: {
    lamps: ["Vloerlamp", "Tv-strip", "Bureau"],
    brightness: "Helderheid",
    off: "Uit",
  },
};

/** What is in the window of a room: a slider for all of it and a switch per lamp. */
class RoomExample extends LitElement {
  static styles = [twSheet];

  static properties = { hass: { attribute: false }, on: { state: true } };

  constructor() {
    super();
    this.on = [true, true, false];
    this.level = 80;
    this.bar = new SlideBar(this, {
      current: () => this.level,
      commit: (value) => {
        this.level = value;
      },
    });
    this.toggles = this.on.map((_, n) => {
      const name = () => (TEXTS[previewLanguage()] ?? TEXTS.en).lamps[n];
      return new Toggle(this, {
        name,
        current: () => this.on[n],
        set: (on) => {
          this.on = this.on.with(n, on);
        },
        failed: () => noAnswer(this.hass, name()),
      });
    });
    this.addController(new ThemeController(this));
  }

  render() {
    const { lamps, brightness, off } = TEXTS[previewLanguage()] ?? TEXTS.en;
    return html`${slider({ bar: this.bar, label: brightness })}
      <ul style="margin-top:12px">
        ${lamps.map((name, n) =>
          row({
            icon: "solar:lightbulb-bold-duotone",
            lit: this.on[n],
            name,
            second: this.on[n] ? `${this.bar.value}%` : off,
            control: onOff(this.toggles[n]),
            onOpen: () =>
              openWindow({
                heading: name,
                hass: this.hass,
                content: slider({ bar: this.bar, label: brightness }),
              }),
          }),
        )}
      </ul>`;
  }
}
if (!customElements.get("room-example"))
  customElements.define("room-example", RoomExample);
