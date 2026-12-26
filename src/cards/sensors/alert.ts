/* An "attention needed" card from real checks (offline lights, low batteries, updates,
 * stale backups). Green tick when everything's clear. As `variant: compact` it's one line, and
 * nothing at all when everything's clear. Both open the Needs you window. */
import { LitElement, html, css, type TemplateResult } from "lit";
import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { property, state } from "lit/decorators.js";

import { row, type RowOptions } from "@/foundation/row";
import { type } from "@/foundation/type";
import { updateWindow } from "@/foundation/window";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import type {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";
import {
  byKind,
  excludePattern,
  findItems,
  kindsOf,
  type AlertCheck,
  type AlertItem,
} from "./alert-items";
import { openNeedsYou } from "./attention-window";

const EDITOR_SCHEMA = [
  {
    name: "variant",
    selector: { select: { options: ["compact"] } },
  },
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

export interface AlertConfig extends LovelaceCardConfig {
  checks: AlertCheck[];
  /** `compact`: one line that opens the window, and no room at all when nothing is wrong. */
  variant?: "compact";
}

/** The rows of the card: the lamps together, the rest one each. */
function rowsOf(items: AlertItem[], hl: unknown): RowOptions[] {
  const lamps = items.filter((i) => i.kind === "lamp");
  return items
    .filter((i) => i.kind !== "lamp" || i === lamps[0])
    .map((i) => {
      switch (i.kind) {
        case "lamp":
          return {
            name: t(hl, "alert.lights_offline", { count: lamps.length }),
            second: lamps.map((l) => l.name).join(", "),
          };
        case "battery":
          return {
            name: t(hl, "alert.low_battery"),
            second: `${i.name} (${i.n}%)`,
          };
        case "updates":
          return {
            name: t(hl, "alert.updates"),
            second: t(hl, "alert.updates_available", { n: i.n, count: i.n }),
          };
        default:
          return {
            name: t(hl, "alert.backup"),
            second: t(hl, "common.hours_ago", { n: i.n }),
          };
      }
    });
}

/**
 * fibbers-alert — an "attention needed" card from real checks (offline lights,
 * low batteries, updates, stale backups). Green tick when everything's clear.
 */
@registerCard(
  "fibbers-alert",
  "Fibbers Alert",
  "Attention card driven by real checks.",
  { docs: "cards-status-data-alert" },
)
export class FibbersAlert extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  /** Set by Home Assistant in its editor, where the card always shows. */
  @property({ type: Boolean }) preview = false;

  /** Read by Home Assistant: a hidden card stays connected, so it comes back by itself. */
  connectedWhileHidden = true;

  @state() private config!: AlertConfig;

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

  /** Validate + store the config; throws when `checks` isn't a list or a pattern is wrong, so the editor surfaces it. */
  setConfig(config: AlertConfig): void {
    if (!config || !Array.isArray(config.checks)) {
      throw new Error("fibbers-alert: `checks` must be a list");
    }
    config.checks.forEach(excludePattern);
    this.config = config;
  }

  private _items(): AlertItem[] {
    return this.hass && this.config
      ? findItems(this.hass, this.config.checks)
      : [];
  }

  private _open = (): void => {
    if (this.hass) openNeedsYou(this.hass, this.config);
  };

  // Compact and nothing wrong: no room and no gap. Home Assistant reads `hidden` and hears the
  // event, then hides the cell of the card too.
  protected willUpdate(): void {
    const hide =
      this.config?.variant === "compact" &&
      !this.preview &&
      !!this.hass &&
      !this._items().length;
    if (this.hidden === hide) return;
    this.hidden = hide;
    this.style.display = hide ? "none" : "";
    this.dispatchEvent(
      new CustomEvent("card-visibility-changed", {
        detail: { value: !hide },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Its window has to hear of the new states, also on a page without the menu bar. */
  updated(): void {
    if (this.hass) updateWindow(this.hass);
  }

  // The arrow of foundation/row is grey; on amber it has the color of the text.
  private _compact(items: AlertItem[]): TemplateResult {
    const hl = this.hass;
    const kinds = kindsOf(items)
      .map((kind) => t(hl, `alert.kind.${kind}`))
      .join(", ");
    return html`<button
      type="button"
      class="flex min-h-[60px] w-full cursor-pointer items-center gap-3 rounded-[18px] border border-amber bg-amberbg px-[14px] py-2 text-left text-ink"
      @click=${this._open}
    >
      <fib-icon
        class="h-[26px] w-[26px] flex-none text-amber [--mdc-icon-size:26px]"
        icon="solar:danger-triangle-bold-duotone"
      ></fib-icon>
      <span class="min-w-0 flex-1">
        <span class="${type.name} block hyphens-auto [overflow-wrap:anywhere]"
          >${t(hl, "alert.need", { n: items.length, count: items.length })}</span
        >
        <span class="${type.small} block hyphens-auto [overflow-wrap:anywhere]"
          >${kinds.charAt(0).toUpperCase() + kinds.slice(1)}</span
        >
      </span>
      <svg
        class="h-[18px] w-[18px] flex-none"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="m9 5 7 7-7 7" />
      </svg>
    </button>`;
  }

  /** Render the all-clear tick or the amber findings list, each row opening the window. */
  render(): TemplateResult {
    if (!this.config) return html``;
    const items = this._items();
    const hl = this.hass;
    const alert = items.length > 0;
    if (this.config.variant === "compact") {
      if (alert) return this._compact(byKind(items));
      if (!this.preview) return html``;
    }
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
              ${rowsOf(items, hl).map((r) => row({ ...r, onOpen: this._open }))}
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
