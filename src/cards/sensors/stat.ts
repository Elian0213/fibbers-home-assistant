/* Value tile: icon, label, value + unit, optional trend. Reads `entity` or a literal
 * `value`; tap runs `tap_action` (default more-info). */
import { LitElement, html, css, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { isNumericSensor, pickWhere, registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { arrow, tile } from "@/foundation/row";
import { type } from "@/foundation/type";
import { t } from "@shared/i18n";
import { runAction, type ActionConfig } from "@shared/actions";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { fmtNum, fmtState, friendlyName, isUnavail } from "@shared/util";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon"; // registers <fib-icon>

interface StatConfig extends LovelaceCardConfig {
  entity?: string;
  value?: string | number;
  name?: string;
  icon?: string;
  unit?: string;
  color?: string;
  decimals?: number;
  sub?: string;
  trend?: string;
  tap_action?: ActionConfig;
  absolute_time?: boolean;
}

/** The taps that open something: those show an arrow. */
const OPENS = ["more-info", "navigate", "url"];

const COLORS = ["accent", "amber", "blue", "green", "red"];

/** Icon-box background + foreground per colour — full class strings so Tailwind's scanner keeps them. */
const IC: Record<string, string> = {
  accent: "bg-accentbg text-accent",
  amber: "bg-amberbg text-amber",
  blue: "bg-bluebg text-blueink",
  green: "bg-accentbg text-green",
  red: "bg-amberbg text-red",
};

/** Trend glyph + colour class per direction — full class strings, again for the scanner. */
const TREND_GLYPH: Record<string, string> = { up: "▲", down: "▼", flat: "—" };
const TREND_CLS: Record<string, string> = {
  up: "text-red",
  down: "text-accent",
  flat: "text-ink2",
};

/** Locale-aware number formatting; leaves non-numeric states intact. */
const fmt = (
  hass: HomeAssistant | undefined,
  raw: string | number,
  decimals?: number,
): string => {
  const n = Number(String(raw).replace(",", "."));
  return Number.isFinite(n) ? fmtNum(hass, n, decimals) : String(raw);
};

// ha-form schema for the visual editor (getConfigElement). Unlisted keys (value,
// sub, trend, tap_action) pass through untouched — a YAML config round-trips.
const EDITOR_SCHEMA = [
  { name: "entity", selector: { entity: {} } },
  { name: "name", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  { name: "unit", selector: { text: {} } },
  {
    name: "color",
    selector: {
      select: {
        mode: "dropdown",
        options: COLORS.map((c) => ({ value: c, label: c })),
      },
    },
  },
  { name: "decimals", selector: { number: { min: 0, max: 4, mode: "box" } } },
];

/**
 * fibbers-stat — value tile: icon, label, value + unit, optional trend. Reads
 * `entity` or a literal `value`; tap runs `tap_action` (default more-info).
 */
@registerCard(
  "fibbers-stat",
  "Fibbers Stat",
  "Single value tile — icon, label, value and unit.",
  {
    docs: "cards-status-data-stat",
    suggest: (hass, id) => {
      const st = hass.states[id];
      return isNumericSensor(st) &&
        !isNumericSensor(st, "temperature", "humidity")
        ? { entity: id }
        : null;
    },
  },
)
export class FibbersStat extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: StatConfig;

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
        container-type: inline-size;
      }
    `,
  ];

  static getStubConfig(
    hass: HomeAssistant,
    entities: string[],
    entitiesFallback: string[],
  ): StatConfig {
    const entity = pickWhere(hass, entities, entitiesFallback, isNumericSensor);
    return {
      type: "custom:fibbers-stat",
      ...(entity
        ? { entity }
        : { name: "Temperature", value: 21.4, unit: "°C" }),
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** Validate + store the config; throws when neither `entity` nor `value` is set, or `color` is out of range, so the editor surfaces it. */
  setConfig(config: StatConfig): void {
    if (!config || (!config.entity && config.value == null)) {
      throw new Error("fibbers-stat: `entity` or `value` is required");
    }
    if (config.color != null && !COLORS.includes(config.color)) {
      throw new Error(
        `fibbers-stat: \`color\` must be one of ${COLORS.join(", ")}`,
      );
    }
    this.config = config;
  }

  private _st(): HassEntity | null {
    return this.config && this.config.entity && this.hass
      ? this.hass.states[this.config.entity]
      : null;
  }

  private _offline(): boolean {
    if (!this.config.entity) return false;
    return isUnavail(this._st());
  }

  /** What a tap does, or null when that is nothing. */
  private _action(): ActionConfig | null {
    const { tap_action: tap, entity } = this.config;
    if (tap) return tap.action === "none" ? null : tap;
    return entity ? { action: "more-info" } : null;
  }

  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    const st = this._st();
    const offline = this._offline();
    const color = cfg.color || "accent";

    const icon =
      cfg.icon || (st && st.attributes.icon) || "solar:widget-bold-duotone";
    const label = cfg.name || friendlyName(st, cfg.entity ?? "");
    // A literal `value` is kept verbatim through `fmt`. A timestamp entity renders
    // relative ("2 days ago", live-updating) so an absolute date can't overflow the
    // tile — `absolute_time: true` opts back into the full value. Numeric states go
    // through the locale-aware formatter; anything else (motion, enum) → HA's own
    // localiser instead of printing the raw slug.
    const deviceClass = st && st.attributes && st.attributes.device_class;
    let value = "";
    let valueTpl: TemplateResult | null = null;
    if (offline) value = "";
    else if (cfg.value != null) value = fmt(this.hass, cfg.value, cfg.decimals);
    else if (
      deviceClass === "timestamp" &&
      !cfg.absolute_time &&
      !Number.isNaN(Date.parse(st!.state))
    ) {
      // <ha-relative-time> is HA's own element — if the frontend hasn't defined it
      // (older core, some contexts) it would render blank, so fall back to HA's
      // localised state string.
      if (customElements.get("ha-relative-time")) {
        valueTpl = html`<ha-relative-time
          .hass=${this.hass}
          .datetime=${new Date(st!.state)}
        ></ha-relative-time>`;
      } else {
        value = fmtState(this.hass, st);
      }
    } else {
      const n = Number(String(st!.state).replace(",", "."));
      value = Number.isFinite(n)
        ? fmtNum(this.hass, n, cfg.decimals)
        : fmtState(this.hass, st);
    }
    // eslint-disable-next-line no-nested-ternary -- offline → "", else explicit unit, else the entity's unit
    const unit = offline
      ? ""
      : cfg.unit != null
        ? cfg.unit
        : (st && st.attributes.unit_of_measurement) || "";
    const trend = ["up", "down", "flat"].includes(cfg.trend as string)
      ? cfg.trend
      : null;

    const action = this._action();
    const isNumber = /^[-−\d.,\s\u00a0\u202f]+$/.test(value);

    const inner = html`
      <!-- Half a column has no room for the icon beside the name. -->
      <span class="flex flex-none @max-[240px]:hidden">
        <span
          class="flex h-[44px] w-[44px] items-center justify-center rounded-[14px]
                 ${offline ? "bg-card2 text-ink2" : IC[color]}"
          ><fib-icon
            class="h-[24px] w-[24px] [--mdc-icon-size:24px]"
            icon=${icon}
          ></fib-icon
        ></span>
      </span>
      <span class="min-w-0 flex-1 hyphens-auto [overflow-wrap:anywhere]">
        <span class="flex items-center gap-1">
          <span
            class="min-w-0 ${
              offline ? `${type.name} text-ink` : `${type.small} text-ink2`
            }"
            >${label}</span
          >${action && OPENS.includes(action.action || "") ? arrow : ""}
        </span>
        ${
          offline
            ? html`<span class="${type.small} block font-semibold text-amber"
                >${t(this.hass, st ? "common.offline" : "common.not_available")}</span
              >`
            : html`<span class="flex flex-wrap items-baseline gap-x-1.5">
                <span
                  class="min-w-0 text-ink ${isNumber ? type.figure : type.heading}"
                  >${valueTpl || value}</span
                >
                ${
                  unit
                    ? html`<span class="${type.small} font-semibold text-ink2"
                        >${unit}</span
                      >`
                    : ""
                }
                ${
                  trend
                    ? html`<span
                        class="${type.small} font-semibold ${TREND_CLS[trend]}"
                        >${TREND_GLYPH[trend]}</span
                      >`
                    : ""
                }
              </span>`
        }
        ${
          cfg.sub
            ? html`<span class="${type.small} block text-ink2"
                >${cfg.sub}</span
              >`
            : ""
        }
      </span>
    `;
    const look = "flex min-h-[68px] w-full items-center gap-3 py-2 text-left";
    return tile(
      action
        ? html`<button
            type="button"
            class="${look} cursor-pointer rounded-[10px]"
            @click=${() => runAction(action, this.hass, this, cfg.entity)}
          >
            ${inner}
          </button>`
        : html`<div class=${look}>${inner}</div>`,
    );
  }

  getCardSize(): number {
    return 1;
  }

  getGridOptions(): { columns: number; rows: string; min_columns: number } {
    return { columns: 6, rows: "auto", min_columns: 3 };
  }
}
