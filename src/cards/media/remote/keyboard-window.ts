/* The window to type a text for the field that is in use on the Apple TV. */
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerElement } from "@core/register";
import { button } from "@/foundation/button";
import { status } from "@/foundation/status";
import { type } from "@/foundation/type";
import { openBody, WindowBody } from "@/foundation/window-body";
import { t } from "@shared/i18n";
import type { HomeAssistant } from "@/types/home-assistant";

interface Keyboard {
  remote: string;
  /** On while the Apple TV has a text field in use. */
  sensor: string;
}

// The text goes to the Apple TV and nowhere else: it isn't kept, and never logged.
@registerElement("fibbers-keyboard-window")
export class FibbersKeyboardWindow extends WindowBody<Keyboard> {
  @state() private _step: "ready" | "sent" | "failed" = "ready";

  @state() private _busy = false;

  private _send = async (e: Event): Promise<void> => {
    e.preventDefault();
    const { hass } = this;
    const field = this.renderRoot.querySelector("input");
    if (!hass || !field || this._busy) return;
    const text = field.value;
    this._busy = true;
    try {
      const entry = await hass.callWS<{ config_entry_id: string }>({
        type: "config/entity_registry/get",
        entity_id: this.config.remote,
      });
      await hass.callService("apple_tv", "set_keyboard_text", {
        config_entry_id: entry.config_entry_id,
        text,
      });
      // What was typed in the meantime stays.
      if (field.value === text) field.value = "";
      this._step = "sent";
    } catch {
      this._step = "failed";
    }
    this._busy = false;
  };

  private _wasOpen = true;

  /** Another field opens: what was sent to the one before is old news. */
  protected willUpdate(): void {
    const open = this.hass?.states[this.config.sensor]?.state === "on";
    if (open && !this._wasOpen) this._step = "ready";
    this._wasOpen = open;
  }

  protected content(): TemplateResult {
    const { hass } = this;
    // The field stays when it closes for a moment: what was typed would be gone.
    const open = hass?.states[this.config.sensor]?.state === "on";
    const said = { ready: "", sent: "sent", failed: "not_sent" }[this._step];
    return html`${
        open
          ? nothing
          : status(hass, {
              kind: "empty",
              title: t(hass, "remote.no_field"),
              text: t(hass, "remote.no_field_help"),
              within: true,
            })
      }
      <form
        class="grid grid-cols-1 gap-3 ${open ? "" : "opacity-40"}"
        ?inert=${!open}
        @submit=${this._send}
      >
        <label class="grid gap-2">
          <span class="${type.small} text-muted"
            >${t(hass, "remote.text")}</span
          >
          <input
            class="${type.body} h-14 w-full rounded-box border border-line bg-bg px-3 text-ink outline-mint focus-visible:outline-2"
            type="text"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            @input=${() => {
              this._step = "ready";
            }}
          />
        </label>
        ${button(t(hass, "remote.send"), () => {}, {
          primary: true,
          tall: true,
          submit: true,
          disabled: this._busy,
        })}
      </form>
      <p
        class="${type.small} m-0 min-h-5 ${this._step === "failed" ? "text-orange" : "text-muted"}"
        role="status"
      >
        ${said ? t(hass, `remote.${said}`) : ""}
      </p>`;
  }
}

/** Type a text for the field that is in use on the Apple TV. */
export const openKeyboard = (hass: HomeAssistant, config: Keyboard): void =>
  openBody("fibbers-keyboard-window", config, {
    heading: t(hass, "remote.keyboard"),
    hass,
  });
