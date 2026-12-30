/* The Needs you window: per thing what it is, a line of help and what can be done. */
import { html, type TemplateResult } from "lit";

import { registerElement } from "@core/register";
import { button } from "@/foundation/button";
import { status } from "@/foundation/status";
import { type } from "@/foundation/type";
import { closeWindow } from "@/foundation/window";
import { openBody, WindowBody } from "@/foundation/window-body";
import { t } from "@shared/i18n";
import { agoText } from "@shared/time";
import { moreInfo, navigate } from "@shared/util";
import type { HomeAssistant } from "@/types/home-assistant";
import "@shared/icon";

import {
  type AlertCheck,
  type AlertItem,
  byKind,
  findItems,
} from "./alert-items";

interface Config {
  checks: AlertCheck[];
}

const ICON: Record<AlertItem["kind"], string> = {
  battery: "solar:battery-low-bold-duotone",
  lamp: "solar:lightbulb-bold-duotone",
  updates: "solar:refresh-circle-bold-duotone",
  backup: "solar:danger-triangle-bold-duotone",
};

@registerElement("fibbers-needs-you")
export class FibbersNeedsYou extends WindowBody<Config> {
  private _go(path: string): void {
    closeWindow();
    navigate(path);
  }

  /** The device of the thing in Home Assistant; without one the thing itself. */
  private _device({ device, entity }: AlertItem): TemplateResult {
    return button(t(this.hass, "alert.open_device"), () =>
      device
        ? this._go(`/config/devices/device/${device}`)
        : moreInfo(this, entity),
    );
  }

  private _again({ entity }: AlertItem): void {
    this.hass?.callService("homeassistant", "update_entity", {
      entity_id: entity,
    });
  }

  /** The name, the help and the button of one thing. */
  private _words(item: AlertItem): {
    name: string;
    help: string;
    action: TemplateResult;
  } {
    const hl = this.hass;
    const { name, n } = item;
    switch (item.kind) {
      case "battery":
        return {
          name: t(hl, "alert.battery_left", { name, n }),
          help: t(hl, "alert.battery_help"),
          action: this._device(item),
        };
      case "lamp":
        return {
          name: t(hl, "alert.is_offline", { name }),
          help: t(hl, "alert.offline_help"),
          action: html`<div class="grid grid-cols-2 gap-2">
            ${button(t(hl, "common.retry"), () => this._again(item))}
            ${this._device(item)}
          </div>`,
        };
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
    const { name, help, action } = this._words(item);
    return html`<li class="grid grid-cols-1 gap-3 border-t border-line py-4">
      <div class="flex gap-3">
        <span
          class="flex h-[44px] w-[44px] flex-none items-center justify-center text-orange"
        >
          <fib-icon
            class="h-[24px] w-[24px] [--mdc-icon-size:24px]"
            icon=${ICON[item.kind]}
          ></fib-icon>
        </span>
        <div class="min-w-0 flex-1 self-center" aria-live="polite">
          <h3
            class="${type.body} m-0 font-bold text-ink hyphens-auto [overflow-wrap:anywhere]"
          >
            ${name}
          </h3>
          <p class="${type.small} m-0 text-muted">${help}</p>
        </div>
      </div>
      ${action}
    </li>`;
  }

  protected content(): TemplateResult {
    const hl = this.hass;
    if (!hl) return status(hl, { kind: "loading", within: true });
    const found = byKind(findItems(hl, this.config.checks));
    if (!found.length)
      return status(hl, {
        kind: "empty",
        title: t(hl, "alert.all_clear"),
        within: true,
      });
    return html`<ul class="m-0 list-none p-0">
      ${found.map((item) => this._item(item))}
    </ul>`;
  }

  /** When the last backup was, if a check looks at it. */
  protected footer(): unknown {
    const hl = this.hass;
    const id = this.config.checks.find((c) => c.type === "backup_age")?.entity;
    const at = Date.parse(hl?.states[id ?? ""]?.state ?? "");
    if (Number.isNaN(at)) return null;
    return html`<p class="${type.small} m-0 text-muted">
      ${t(hl, "alert.last_backup", { when: agoText(at, hl) })}
    </p>`;
  }
}

/** Open the Needs you window. */
export function openNeedsYou(hass: HomeAssistant, config: Config): void {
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
