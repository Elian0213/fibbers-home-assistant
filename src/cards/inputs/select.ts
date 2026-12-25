/* Option picker for input_select/select: a chip row for few options, else a self-styled
 * dropdown (never ha-select). Closes on outside-click. */
import { LitElement, html, css, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { chip, chipRow } from "@/foundation/chip";
import { arrowTo, line, tile } from "@/foundation/row";
import { type } from "@/foundation/type";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { pickEntity } from "@shared/util";
import { cx, pressable } from "@shared/variants";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";

const DOMAINS = ["input_select", "select"];

const EDITOR_SCHEMA = [
  { name: "entity", selector: { entity: { domain: DOMAINS } } },
  { name: "name", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  {
    name: "mode",
    selector: {
      select: {
        mode: "dropdown",
        options: [
          { value: "chips", label: "Chips" },
          { value: "dropdown", label: "Dropdown" },
        ],
      },
    },
  },
  { name: "chips_max", selector: { number: { min: 1, mode: "box" } } },
];

interface SelectConfig extends LovelaceCardConfig {
  entity: string;
  name?: string;
  icon?: string;
  mode?: "chips" | "dropdown";
  chips_max?: number;
}

/**
 * fibbers-select — option picker for input_select/select: a chip row for few
 * options, else a self-styled dropdown (never ha-select). Closes on outside-click.
 */
@registerCard(
  "fibbers-select",
  "Fibbers Select",
  "Option picker (chips or dropdown) for input_select and select.",
)
export class FibbersSelect extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: SelectConfig;

  @state() private _open = false;

  private _outside: ((e: MouseEvent) => void) | null = null;

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
      }
    `,
  ];

  static getStubConfig(
    _hass: HomeAssistant,
    entities: string[],
    entitiesFallback: string[],
  ): SelectConfig {
    return {
      type: "custom:fibbers-select",
      entity: pickEntity(
        "input_select",
        entities,
        entitiesFallback,
        "input_select.example",
      ),
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** Validate + store the config; throws when the entity isn't an input_select/select. */
  setConfig(config: SelectConfig): void {
    if (!config || !config.entity) {
      throw new Error("fibbers-select: `entity` is required");
    }
    if (!DOMAINS.includes(String(config.entity).split(".")[0])) {
      throw new Error(
        "fibbers-select: `entity` must be an input_select.* or select.*",
      );
    }
    this.config = config;
    this._open = false;
  }

  /** Drop the document-level outside-click listener so a closed menu can't leak it. */
  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._removeOutside();
  }

  private _st(): HassEntity | undefined {
    return this.hass && this.hass.states[this.config.entity];
  }

  private _options(): string[] {
    const st = this._st();
    return (st && st.attributes && st.attributes.options) || [];
  }

  private _current(): string {
    const st = this._st();
    return st ? st.state : "";
  }

  private _select(opt: string): void {
    if (this.hass) {
      const domain = this.config.entity.split(".")[0];
      this.hass.callService(domain, "select_option", {
        entity_id: this.config.entity,
        option: opt,
      });
    }
    this._close();
  }

  private _openMenu(): void {
    this._removeOutside(); // drop any stale listener before re-opening
    this._open = true;
    this._outside = (e: MouseEvent) => {
      if (!e.composedPath().includes(this)) this._close();
    };
    // defer so the opening click doesn't immediately close it
    setTimeout(() => document.addEventListener("click", this._outside!), 0);
  }

  private _close(): void {
    this._open = false;
    this._removeOutside();
  }

  private _removeOutside(): void {
    if (this._outside) {
      document.removeEventListener("click", this._outside);
      this._outside = null;
    }
  }

  /** Render chips or dropdown per `mode` (auto: chips when options ≤ chips_max). */
  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    const st = this._st();
    const head = {
      name: cfg.name || st?.attributes.friendly_name || cfg.entity,
      icon: cfg.icon || st?.attributes.icon || "solar:list-bold-duotone",
    };
    if (!st)
      return tile(
        line({ ...head, offline: t(this.hass, "common.not_available") }),
      );
    const options = this._options();
    const current = this._current();
    const max = cfg.chips_max != null ? cfg.chips_max : 6;
    let mode: "chips" | "dropdown";
    if (cfg.mode === "chips" || cfg.mode === "dropdown") mode = cfg.mode;
    else mode = options.length <= max ? "chips" : "dropdown";
    return tile(
      html`${line({ ...head, lit: true })}
      ${
        mode === "chips"
          ? chipRow(
              options.map((o) =>
                chip({
                  label: o,
                  on: o === current,
                  onTap: () => this._select(o),
                }),
              ),
            )
          : this._renderDropdown(options, current)
      }`,
      { cls: "pb-4" },
    );
  }

  private _renderDropdown(options: string[], current: string): TemplateResult {
    return html`<div class="relative">
      <button
        type="button"
        class="${type.body} flex min-h-[48px] w-full items-center justify-between gap-2 rounded-[14px] border border-line bg-card2 px-4 py-2 text-left text-ink ${pressable({ hover: "bright" })}"
        aria-haspopup="listbox"
        aria-expanded=${this._open ? "true" : "false"}
        @click=${() => (this._open ? this._close() : this._openMenu())}
      >
        <span class="min-w-0 [overflow-wrap:anywhere]">${current || "—"}</span>
        ${arrowTo(this._open ? "up" : "down")}
      </button>
      ${this._open ? this._renderMenu(options, current) : ""}
    </div>`;
  }

  private _renderMenu(options: string[], current: string): TemplateResult {
    // eslint-disable-next-line lit-a11y/accessible-name -- self-styled menu; the trigger button carries the label
    return html`<div
      class="absolute left-0 right-0 top-[calc(100%+4px)] z-10 max-h-[300px] overflow-auto overscroll-contain
           rounded-[14px] border border-line bg-card p-1 shadow-[0_10px_30px_rgba(0,0,0,.5)]"
      role="listbox"
    >
      ${options.map(
        (o) =>
          html`<button
            type="button"
            role="option"
            aria-selected=${o === current ? "true" : "false"}
            class="${cx(
              type.body,
              "flex min-h-[48px] w-full items-center justify-between gap-2 rounded-[10px] px-3 py-2 text-left",
              pressable({ hover: "tint" }),
              o === current ? "text-accent" : "text-ink",
            )}"
            @click=${() => this._select(o)}
          >
            <span class="min-w-0 [overflow-wrap:anywhere]">${o}</span>
            ${
              o === current
                ? html`<fib-icon
                    class="h-[20px] w-[20px] flex-none text-accent [--mdc-icon-size:20px]"
                    icon="solar:check-circle-bold-duotone"
                  ></fib-icon>`
                : ""
            }
          </button>`,
      )}
    </div>`;
  }

  getCardSize(): number {
    return 1;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
