/* Slider/stepper for input_number & number.* drag UI, debounced writes; respects entity
 * min/max/step. */
import { LitElement, html, css, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { forDomains, registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { line, tile } from "@/foundation/row";
import { type Range, SlideBar, slider } from "@/foundation/slider";
import { type } from "@/foundation/type";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import {
  fmtNum,
  friendlyName,
  isUnavail,
  pickEntity,
  snapToStep,
} from "@shared/util";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";

const DOMAINS = ["input_number", "number"];

const EDITOR_SCHEMA = [
  { name: "entity", selector: { entity: { domain: DOMAINS } } },
  { name: "name", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  { name: "unit", selector: { text: {} } },
  { name: "step", selector: { number: {} } },
  {
    name: "mode",
    selector: {
      select: {
        mode: "dropdown",
        options: [
          { value: "slider", label: "Slider" },
          { value: "stepper", label: "Stepper" },
        ],
      },
    },
  },
];

interface NumberConfig extends LovelaceCardConfig {
  entity: string;
  name?: string;
  icon?: string;
  unit?: string;
  step?: number;
  mode?: "slider" | "stepper";
}

/**
 * fibbers-number — slider/stepper for input_number & number.*, with drag UI and
 * debounced writes; respects the entity min/max/step.
 */
@registerCard(
  "fibbers-number",
  "Fibbers Number",
  "Slider / stepper for input_number and number.",
  {
    docs: "cards-inputs-controls-number",
    suggest: forDomains("input_number", "number"),
  },
)
export class FibbersNumber extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: NumberConfig;

  private _bar = new SlideBar(this, {
    range: () => this._bounds(),
    current: () => {
      const n = Number(this._st()?.state);
      return Number.isFinite(n) ? n : this._bounds().min;
    },
    commit: (value) => this._svc(value),
  });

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
  ): NumberConfig {
    return {
      type: "custom:fibbers-number",
      entity: pickEntity(
        "input_number",
        entities,
        entitiesFallback,
        pickEntity(
          "number",
          entities,
          entitiesFallback,
          "input_number.example",
        ),
      ),
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** Validate + store the config; throws when the entity isn't an input_number/number. */
  setConfig(config: NumberConfig): void {
    if (!config || !config.entity) {
      throw new Error("fibbers-number: `entity` is required");
    }
    if (!DOMAINS.includes(String(config.entity).split(".")[0])) {
      throw new Error(
        "fibbers-number: `entity` must be an input_number.* or number.*",
      );
    }
    if (this.config) this._bar.settle();
    this.config = config;
  }

  private _st(): HassEntity | undefined {
    return this.hass && this.hass.states[this.config.entity];
  }

  private _bounds(): Range {
    const a = this._st()?.attributes ?? {};
    const min = Number(a.min != null ? a.min : 0);
    const max = Number(a.max != null ? a.max : 100);
    const raw = Number(this.config.step != null ? this.config.step : a.step);
    const step = Number.isFinite(raw) && raw > 0 ? raw : 1;
    return { min, max: max > min ? max : min + 1, step };
  }

  private _decimals(): number {
    const s = this._bounds().step;
    if (Number.isInteger(s)) return 0;
    const i = String(s).indexOf(".");
    return i < 0 ? 0 : String(s).length - i - 1;
  }

  private _svc(value: number): Promise<unknown> | undefined {
    if (!this.hass) return undefined;
    const domain = this.config.entity.split(".")[0]; // input_number | number
    return this.hass.callService(domain, "set_value", {
      entity_id: this.config.entity,
      value,
    });
  }

  private _bump(dir: number): void {
    const { min, max, step } = this._bounds();
    this._bar.set(snapToStep(this._bar.value + dir * step, min, max, step));
  }

  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    const hl = this.hass;
    const st = this._st();
    const name = cfg.name || friendlyName(st, cfg.entity);
    const head = {
      name,
      icon:
        cfg.icon || (st && st.attributes.icon) || "solar:tuning-2-bold-duotone",
      lit: true,
    };
    if (isUnavail(st))
      return tile(
        line({ ...head, lit: false, offline: t(hl, "common.offline") }),
      );
    const unit =
      cfg.unit != null ? cfg.unit : st!.attributes.unit_of_measurement || "";
    const text = `${fmtNum(hl, this._bar.value, this._decimals())}${unit ? ` ${unit}` : ""}`;
    if (cfg.mode === "stepper")
      return tile(line({ ...head, control: this._stepper(text) }));
    return tile(
      html`${line(head)} ${slider({ bar: this._bar, label: name, text })}`,
      { cls: "pb-4" },
    );
  }

  private _stepper(text: string): TemplateResult {
    return html`<div class="flex flex-none items-center gap-1">
      ${this._stepBtn("solar:minus-circle-bold-duotone", -1)}
      <span
        class="${type.name} min-w-[56px] text-center tabular-nums text-ink"
        aria-live="polite"
        >${text}</span
      >
      ${this._stepBtn("solar:add-circle-bold-duotone", 1)}
    </div>`;
  }

  private _stepBtn(icon: string, dir: number): TemplateResult {
    return html`<button
      type="button"
      class="flex h-[44px] w-[44px] flex-none cursor-pointer items-center justify-center rounded-full bg-card2 text-accent transition-transform hover:brightness-110 active:scale-90"
      aria-label=${t(this.hass, dir > 0 ? "number.more" : "number.less")}
      @click=${() => this._bump(dir)}
    >
      <fib-icon
        class="h-[24px] w-[24px] [--mdc-icon-size:24px]"
        icon=${icon}
      ></fib-icon>
    </button>`;
  }

  getCardSize(): number {
    return 1;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
