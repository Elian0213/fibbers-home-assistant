/* Last/next backup and result; amber when stale (> `stale_hours`) or the `result` entity
 * reports a failure. */
import { LitElement, html, css, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { pickWhere, registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { type } from "@/foundation/type";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { agoText, timeOfDay } from "@shared/time";
import { isUnavail } from "@shared/util";
import type {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";

interface BackupConfig extends LovelaceCardConfig {
  entity: string;
  name?: string;
  result?: string;
  next?: string;
  stale_hours?: number;
}

const EDITOR_SCHEMA = [
  { name: "entity", selector: { entity: { domain: "sensor" } } },
  { name: "name", selector: { text: {} } },
  { name: "result", selector: { entity: {} } },
  { name: "next", selector: { entity: { domain: "sensor" } } },
  { name: "stale_hours", selector: { number: { min: 0, mode: "box" } } },
];

/** Relative "N ago" text plus raw `hours` for a timestamp; a non-timestamp reports Infinity hours so the caller can warn. */
function ago(
  iso: string,
  hl: HomeAssistant | string | undefined,
): { text: string; hours: number } {
  const time = Date.parse(iso);
  // A non-timestamp state (a broken sensor) counts as infinitely stale so the
  // card warns, rather than hours:0 masquerading as a fresh backup.
  if (Number.isNaN(time)) return { text: String(iso), hours: Infinity };
  return { text: agoText(time, hl), hours: (Date.now() - time) / 3.6e6 };
}
/** Localised HH:MM for a timestamp; echoes the raw string when it isn't one. */
const clock = (hl: unknown, iso: string): string =>
  timeOfDay(hl, iso) || String(iso);

/**
 * fibbers-backup — last/next backup and result; amber when stale
 * (> `stale_hours`) or the `result` entity reports a failure.
 */
@registerCard(
  "fibbers-backup",
  "Fibbers Backup",
  "Backup status — last run, result and next.",
  { docs: "cards-status-data-backup" },
)
export class FibbersBackup extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: BackupConfig;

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
  ): BackupConfig {
    return {
      type: "custom:fibbers-backup",
      entity:
        pickWhere(
          hass,
          entities,
          entitiesFallback,
          (st) =>
            st.attributes.device_class === "timestamp" &&
            /^sensor\..*backup/.test(st.entity_id),
        ) ?? "sensor.backup_last_successful_automatic_backup",
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** Validate + store the config; throws when the last-backup `entity` is missing so the editor surfaces it. */
  setConfig(config: BackupConfig): void {
    if (!config || !config.entity) {
      throw new Error(
        "fibbers-backup: `entity` (last-backup timestamp) is required",
      );
    }
    this.config = config;
  }

  /** Render the tile — computes staleness/failure and paints amber when either trips. */
  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    const hl = this.hass;
    const st = this.hass && this.hass.states[cfg.entity];

    const gone = isUnavail(st);
    let value: string;
    let sub: string;
    let warn: boolean;
    if (gone) {
      value = "";
      sub = t(hl, "backup.none");
      warn = true;
    } else {
      const a = ago(st!.state, hl);
      const stale = a.hours > (cfg.stale_hours != null ? cfg.stale_hours : 26);
      let failed = false;
      if (cfg.result) {
        const r = this.hass!.states[cfg.result];
        failed =
          !!r && ["off", "failed", "error", "false"].includes(String(r.state));
      }
      value = a.text;
      const bits = [t(hl, failed ? "backup.failed" : "backup.succeeded")];
      if (cfg.next) {
        const n = this.hass!.states[cfg.next];
        if (n && !isUnavail(n))
          bits.push(t(hl, "backup.next", { time: clock(hl, n.state) }));
      }
      sub = bits.join(" · ");
      warn = stale || failed;
    }

    return html`<div
      class="flex min-h-[78px] items-center gap-3 rounded-[20px] border px-4 py-3
             ${warn ? "border-amberline bg-amberbg" : "border-line bg-card"}"
    >
      <!-- Half a column has no room for the icon beside the name. -->
      <span class="flex flex-none @max-[240px]:hidden">
        <span
          class="flex h-[44px] w-[44px] items-center justify-center rounded-[14px]
                 ${warn ? "text-amber" : "bg-accentbg text-accent"}"
          ><fib-icon
            class="h-[24px] w-[24px] [--mdc-icon-size:24px]"
            icon="solar:diskette-bold-duotone"
          ></fib-icon
        ></span>
      </span>
      <div class="min-w-0 flex-1 hyphens-auto [overflow-wrap:anywhere]">
        <div
          class=${gone ? `${type.name} text-ink` : `${type.small} text-ink2`}
        >
          ${cfg.name || t(hl, "backup.default_name")}
        </div>
        ${value ? html`<div class="${type.heading} text-ink">${value}</div>` : ""}
        <div
          class="${type.small} ${warn ? "font-semibold text-amber" : "text-ink2"}"
        >
          ${sub}
        </div>
      </div>
    </div>`;
  }

  getCardSize(): number {
    return 1;
  }

  getGridOptions(): { columns: number; rows: string; min_columns: number } {
    return { columns: 6, rows: "auto", min_columns: 3 };
  }
}
