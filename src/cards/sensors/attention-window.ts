/* The Needs you window of fibbers-alert: per thing what it is, a line of help and one button. */
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerElement } from "@core/register";
import { button } from "@/foundation/button";
import { empty, loading } from "@/foundation/states";
import { type } from "@/foundation/type";
import { closeWindow } from "@/foundation/window";
import { openBody, WindowBody } from "@/foundation/window-body";
import { t } from "@shared/i18n";
import { moreInfo, navigate } from "@shared/util";
import type { HomeAssistant } from "@/types/home-assistant";
import "@shared/icon";

import type { AlertConfig } from "./alert";
import { byKind, findItems, type AlertItem } from "./alert-items";

/** How asking Home Assistant to look at a lamp again went. */
type Asked = "busy" | "done" | "failed";

const key = (item: AlertItem): string => `${item.kind} ${item.entity}`;

const ICON: Record<AlertItem["kind"], string> = {
  battery: "solar:battery-low-bold-duotone",
  lamp: "solar:lightbulb-bold-duotone",
  updates: "solar:refresh-circle-bold-duotone",
  backup: "solar:danger-triangle-bold-duotone",
};

@registerElement("fibbers-needs-you")
export class FibbersNeedsYou extends WindowBody<AlertConfig> {
  @state() private _asked = new Map<string, Asked>();

  // What the window showed before. A lamp that was asked for stays when it's back, to say so.
  private _shown: AlertItem[] = [];

  private _back = new Set<string>();

  protected willUpdate(): void {
    if (!this.hass || !this.config) return;
    const now = byKind(findItems(this.hass, this.config.checks));
    const found = new Map(now.map((item) => [key(item), item]));
    const before = new Set(this._shown.map(key));
    const stays = this._shown.flatMap((item) => {
      const still = found.get(key(item));
      if (still) return [still];
      return item.kind === "lamp" && this._asked.has(item.entity) ? [item] : [];
    });
    this._shown = [...stays, ...now.filter((item) => !before.has(key(item)))];
    this._back = new Set(
      this._shown.filter((item) => !found.has(key(item))).map(key),
    );
  }

  private async _ask(entity: string): Promise<void> {
    const mark = (how: Asked): void => {
      this._asked = new Map(this._asked).set(entity, how);
    };
    mark("busy");
    try {
      await this.hass?.callService("homeassistant", "update_entity", {
        entity_id: [entity],
      });
      mark("done");
    } catch {
      mark("failed");
    }
  }

  private _go(path: string): void {
    closeWindow();
    navigate(path);
  }

  /** The name, the help and the button of one thing. */
  private _words(item: AlertItem): {
    name: string;
    help?: string;
    action?: TemplateResult;
    fine?: boolean;
  } {
    const hl = this.hass;
    const { name, n, entity, device } = item;
    switch (item.kind) {
      case "battery":
        return {
          name: t(hl, "alert.battery_left", { name, n }),
          help: t(hl, "alert.battery_help"),
          action: button(t(hl, "alert.open_device"), () =>
            device
              ? this._go(`/config/devices/device/${device}`)
              : moreInfo(this, entity),
          ),
        };
      case "lamp": {
        if (this._back.has(key(item)))
          return { name: t(hl, "alert.is_back", { name }), fine: true };
        const asked = this._asked.get(entity);
        const help = {
          busy: "alert.looking",
          done: "alert.still_offline",
          failed: "alert.no_answer",
        };
        return {
          name: t(hl, "alert.is_offline", { name }),
          help: t(hl, asked ? help[asked] : "alert.offline_help"),
          action: button(t(hl, "common.retry"), () => this._ask(entity), {
            disabled: asked === "busy",
          }),
        };
      }
      case "updates":
        return {
          name: t(hl, "alert.updates_ready", { n, count: n }),
          help: t(hl, n > 1 ? "alert.updates_more" : "alert.updates_only", {
            name,
            n: n - 1,
          }),
          action: button(t(hl, "alert.see_updates"), () =>
            this._go("/config/updates"),
          ),
        };
      default:
        return {
          name: t(hl, "alert.backup_old", { n, count: n }),
          help: t(hl, "alert.backup_help"),
          action: button(t(hl, "alert.see_backups"), () =>
            this._go("/config/backup"),
          ),
        };
    }
  }

  private _item(item: AlertItem): TemplateResult {
    const { name, help, action, fine } = this._words(item);
    return html`<li class="grid grid-cols-1 gap-3 border-t border-line py-4">
      <div class="flex gap-3">
        <span
          class="flex h-[44px] w-[44px] flex-none items-center justify-center rounded-[14px] ${
            fine ? "bg-card2 text-green" : "bg-amberbg text-amber"
          }"
        >
          <fib-icon
            class="h-[24px] w-[24px] [--mdc-icon-size:24px]"
            icon=${fine ? "solar:check-circle-bold-duotone" : ICON[item.kind]}
          ></fib-icon>
        </span>
        <div class="min-w-0 flex-1 self-center" aria-live="polite">
          <h3
            class="${type.body} m-0 font-bold text-ink hyphens-auto [overflow-wrap:anywhere]"
          >
            ${name}
          </h3>
          ${
            help
              ? html`<p class="${type.small} m-0 text-ink2">${help}</p>`
              : nothing
          }
        </div>
      </div>
      ${action ?? nothing}
    </li>`;
  }

  protected content(): TemplateResult {
    const hl = this.hass;
    if (!hl) return loading(hl);
    if (!this._shown.length) return empty(t(hl, "alert.all_clear"));
    return html`<ul class="m-0 list-none p-0">
      ${this._shown.map((item) => this._item(item))}
    </ul>`;
  }
}

/** Open the Needs you window of an alert card. */
export function openNeedsYou(hass: HomeAssistant, config: AlertConfig): void {
  openBody("fibbers-needs-you", config, {
    heading: (now) => {
      const n = findItems(now, config.checks).length;
      return n
        ? t(now, "alert.need", { n, count: n })
        : t(now, "alert.all_clear");
    },
    hass,
  });
}

declare global {
  interface HTMLElementTagNameMap {
    "fibbers-needs-you": FibbersNeedsYou;
  }
}
