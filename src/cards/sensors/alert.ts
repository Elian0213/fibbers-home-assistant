/* An "attention needed" card from real checks (offline lights, low batteries, updates,
 * stale backups). Green tick when everything's clear. */
import { LitElement, html, css, type TemplateResult } from "lit";
import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { property, state } from "lit/decorators.js";

import { row } from "@/foundation/row";
import { type } from "@/foundation/type";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { friendlyName, moreInfo, isUnavail } from "@shared/util";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";

const EDITOR_SCHEMA = [
  {
    name: "checks",
    selector: {
      object: {
        multiple: true,
        label_field: "type",
        fields: {
          type: {
            label: "Check",
            required: true,
            selector: {
              select: {
                options: [
                  "unavailable_lights",
                  "low_battery",
                  "updates",
                  "backup_age",
                ],
              },
            },
          },
          exclude: {
            label: "Exclude",
            selector: { entity: { multiple: true } },
          },
          exclude_pattern: { label: "Exclude pattern", selector: { text: {} } },
          below: {
            label: "Below (%)",
            selector: { number: { min: 0, max: 100 } },
          },
          entity: { label: "Entity", selector: { entity: {} } },
          max_hours: { label: "Max hours", selector: { number: { min: 1 } } },
        },
      },
    },
  },
];

/** A single check in a `fibbers-alert` config; `_excludeRe` is the compiled `exclude_pattern`. */
interface AlertCheck {
  type?: string;
  exclude?: string[];
  exclude_pattern?: string;
  below?: number;
  entity?: string;
  max_hours?: number;
  _excludeRe?: RegExp;
}

interface AlertConfig extends LovelaceCardConfig {
  checks: AlertCheck[];
}

/** One rendered finding row — a label, its detail line, and the entity it taps through to. */
interface Finding {
  label: string;
  detail: string;
  entity: string;
}

/**
 * Precompile a check's `exclude_pattern` once (case-insensitive) and validate it
 * in setConfig, so a bad pattern is a clear config error, not a per-render throw.
 */
function compileCheck(check: AlertCheck): AlertCheck {
  if (!check || !check.exclude_pattern) return check;
  try {
    return { ...check, _excludeRe: new RegExp(check.exclude_pattern, "i") };
  } catch (e) {
    throw new Error(
      `fibbers-alert: invalid exclude_pattern "${check.exclude_pattern}" — ${(e as Error).message}`,
    );
  }
}

/** True when a compiled exclude regex hits the state — matches id AND friendly name, since the pattern is written from what's on screen. */
const excludedBy = (re: RegExp | undefined, s: HassEntity): boolean =>
  !!re && (re.test(s.entity_id) || re.test(friendlyName(s)));

/** Run one check against all states, returning `{label, detail, entity}` findings (empty when clear). */
function runCheck(
  check: AlertCheck,
  hass: HomeAssistant,
  hl: HomeAssistant | string | undefined,
): Finding[] {
  const states = Object.values(hass.states);
  const out: Finding[] = [];
  // eslint-disable-next-line default-case -- an unknown check type is an intentional no-op
  switch (check.type) {
    case "unavailable_lights": {
      const exclude = check.exclude || [];
      const re = check._excludeRe;
      const offline = states.filter(
        (s) =>
          s.entity_id.startsWith("light.") &&
          !exclude.includes(s.entity_id) &&
          !excludedBy(re, s) &&
          isUnavail(s),
      );
      if (offline.length)
        out.push({
          label: t(hl, "alert.lights_offline", { count: offline.length }),
          detail: offline.map((st) => friendlyName(st)).join(", "),
          entity: offline[0].entity_id,
        });
      break;
    }
    case "low_battery": {
      const below = check.below != null ? check.below : 20;
      const re = check._excludeRe;
      states
        .filter(
          (s) =>
            (s.attributes || {}).device_class === "battery" &&
            !Number.isNaN(parseFloat(s.state)) &&
            parseFloat(s.state) < below &&
            !excludedBy(re, s),
        )
        .forEach((s) =>
          out.push({
            label: t(hl, "alert.low_battery"),
            detail: `${friendlyName(s)} (${s.state}%)`,
            entity: s.entity_id,
          }),
        );
      break;
    }
    case "updates": {
      const ups = states.filter(
        (s) => s.entity_id.startsWith("update.") && s.state === "on",
      );
      if (ups.length)
        out.push({
          label: t(hl, "alert.updates"),
          detail: t(hl, "alert.updates_available", {
            n: ups.length,
            count: ups.length,
          }),
          entity: ups[0].entity_id,
        });
      break;
    }
    case "backup_age": {
      const st = check.entity ? hass.states[check.entity] : undefined;
      const max = check.max_hours != null ? check.max_hours : 26;
      if (st && !isUnavail(st)) {
        const ts = Date.parse(st.state);
        if (!Number.isNaN(ts)) {
          const hours = (Date.now() - ts) / 3.6e6;
          if (hours > max)
            out.push({
              label: t(hl, "alert.backup"),
              detail: t(hl, "common.hours_ago", { n: Math.round(hours) }),
              entity: check.entity as string,
            });
        }
      }
      break;
    }
  }
  return out;
}

/**
 * fibbers-alert — an "attention needed" card from real checks (offline lights,
 * low batteries, updates, stale backups). Green tick when everything's clear.
 */
@registerCard(
  "fibbers-alert",
  "Fibbers Alert",
  "Attention card driven by real checks.",
)
export class FibbersAlert extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: AlertConfig;

  private _checks: AlertCheck[] = [];

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
      }
    `,
  ];

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  static getStubConfig(): AlertConfig {
    return {
      type: "custom:fibbers-alert",
      checks: [{ type: "unavailable_lights" }, { type: "updates" }],
    };
  }

  /** Validate + store the config and precompile each check's exclude regex; throws when `checks` isn't a list so the editor surfaces it. */
  setConfig(config: AlertConfig): void {
    if (!config || !Array.isArray(config.checks)) {
      throw new Error("fibbers-alert: `checks` must be a list");
    }
    this.config = config;
    this._checks = config.checks.map(compileCheck);
  }

  private _findings(): Finding[] {
    if (!this.hass) return [];
    const { hass } = this;
    const out: Finding[] = [];
    const hl = this.hass;
    this._checks.forEach((c) => {
      try {
        out.push(...runCheck(c, hass, hl));
      } catch (_) {
        /* a bad check never breaks the card */
      }
    });
    return out;
  }

  private _moreInfo(entity: string): void {
    moreInfo(this, entity);
  }

  /** Render the all-clear tick or the amber findings list, each row tapping through to more-info. */
  render(): TemplateResult {
    if (!this.config) return html``;
    const findings = this._findings();
    const hl = this.hass;
    const alert = findings.length > 0;
    return html`<div
      class="rounded-[20px] border px-4 py-1 ${
        alert ? "border-amberline bg-amberbg" : "border-line bg-card"
      }"
    >
      <div
        class="flex min-h-[48px] items-center gap-2 ${
          alert ? "text-amber" : "text-green"
        }"
      >
        <fib-icon
          class="h-[24px] w-[24px] flex-none [--mdc-icon-size:24px]"
          icon=${
            alert
              ? "solar:danger-triangle-bold-duotone"
              : "solar:check-circle-bold-duotone"
          }
        ></fib-icon>
        ${
          alert
            ? html`<h2 class="${type.heading} m-0 min-w-0">
                ${t(hl, "alert.attention_needed")}
              </h2>`
            : html`<span class="${type.name} min-w-0"
                >${t(hl, "alert.all_clear")}</span
              >`
        }
      </div>
      ${
        alert
          ? html`<ul>
              ${findings.map((f) =>
                row({
                  name: f.label,
                  second: f.detail,
                  onOpen: () => this._moreInfo(f.entity),
                }),
              )}
            </ul>`
          : ""
      }
    </div>`;
  }

  getCardSize(): number {
    return 2;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
