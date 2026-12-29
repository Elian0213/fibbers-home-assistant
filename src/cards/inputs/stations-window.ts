/* The Radio stations window: every option of a select as a list, the chosen one marked. It says
 * "playing" only while the speaker of `player` plays, else "chosen". */
import { html, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerElement } from "@core/register";
import { button } from "@/foundation/button";
import { missing, status } from "@/foundation/status";
import { type } from "@/foundation/type";
import { openBody, WindowBody } from "@/foundation/window-body";
import { t } from "@shared/i18n";
import { friendlyName, isUnavail } from "@shared/util";
import { cx } from "@/foundation/variants";
import type { HomeAssistant } from "@/types/home-assistant";
import "@shared/icon";

const PAGE = 10;

/** fibbers-stations-window — what the Radio stations window shows. */
@registerElement("fibbers-stations-window")
export class FibbersStationsWindow extends WindowBody<{
  entity: string;
  player?: string;
}> {
  @state() private _shown = PAGE;

  private get _options(): string[] {
    const st = this.hass?.states[this.config.entity];
    return (!isUnavail(st) && (st?.attributes.options as string[])) || [];
  }

  private _select(option: string): void {
    const { entity } = this.config;
    Promise.resolve(
      this.hass?.callService(entity.split(".")[0], "select_option", {
        entity_id: entity,
        option,
      }),
    ).catch(() => {});
  }

  private _row(option: string, picked: boolean): TemplateResult {
    const playing =
      this.hass?.states[this.config.player ?? ""]?.state === "playing";
    return html`<li class="border-t border-line first:border-transparent">
      <button
        type="button"
        class="flex min-h-[60px] w-full cursor-pointer items-center gap-3 rounded-box py-2 text-left"
        aria-pressed=${picked ? "true" : "false"}
        @click=${() => this._select(option)}
      >
        <span
          class=${cx(
            "flex h-[44px] w-[44px] flex-none items-center justify-center rounded-box",
            picked ? "bg-mintbg text-mint" : "bg-card2 text-muted",
          )}
          ><fib-icon
            class="h-[24px] w-[24px] [--mdc-icon-size:24px]"
            icon="solar:soundwave-bold-duotone"
          ></fib-icon
        ></span>
        <span
          class="${type.name} min-w-0 flex-1 text-ink hyphens-auto [overflow-wrap:anywhere]"
          >${option}</span
        >
        ${
          picked
            ? html`<span
                class="${type.small} flex flex-none items-center gap-1 text-mint"
                ><svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    d="M5 12.5l4.5 4.5L19 7.5"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.4"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  ></path></svg
                >${t(this.hass, playing ? "select.playing" : "select.chosen")}</span
              >`
            : ""
        }
      </button>
    </li>`;
  }

  protected content(): unknown {
    const { entity } = this.config;
    const st = this.hass?.states[entity];
    if (!st) return missing(this.hass, entity, "entity");
    const options = this._options;
    if (!options.length)
      return status(this.hass, {
        kind: "empty",
        title: t(
          this.hass,
          isUnavail(st) ? "common.not_available" : "select.none",
        ),
        within: true,
      });
    return html`<ul>
      ${options
        .slice(0, this._shown)
        .map((option) => this._row(option, option === st.state))}
    </ul>`;
  }

  protected footer(): unknown {
    const rest = this._options.length - this._shown;
    if (rest <= 0) return null;
    return button(
      t(this.hass, "common.show_more", { n: Math.min(PAGE, rest) }),
      () => {
        this._shown += PAGE;
      },
    );
  }
}

/** Open the window with every option of this select; `player` is the speaker that plays it. */
export function openStations(
  hass: HomeAssistant,
  entityId: string,
  player?: string,
): void {
  openBody(
    "fibbers-stations-window",
    { entity: entityId, player },
    {
      heading: (now) => friendlyName(now.states[entityId], entityId),
      line: (now) => {
        const st = now.states[entityId];
        const count = ((st?.attributes.options as string[]) ?? []).length;
        return isUnavail(st) ? undefined : t(now, "select.stations", { count });
      },
      hass,
      entity: entityId,
    },
  );
}
