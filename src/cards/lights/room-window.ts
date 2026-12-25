// The window of a room: a slider for all of it, a switch per lamp and its scenes.
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerElement } from "@core/register";
import { button } from "@/foundation/button";
import { row } from "@/foundation/row";
import { SlideBar, slider } from "@/foundation/slider";
import { empty } from "@/foundation/states";
import { entityToggles, onOff } from "@/foundation/switch";
import { type } from "@/foundation/type";
import { openBody, WindowBody } from "@/foundation/window-body";
import { setLightBrightness } from "@shared/actions";
import { t } from "@shared/i18n";
import {
  brightnessPct,
  friendlyName,
  isLight,
  isUnavail,
  moreInfo,
} from "@shared/util";
import { cx } from "@shared/variants";
import type { HassEntity, HomeAssistant } from "@/types/home-assistant";
import "@shared/icon";

/** What {@link openRoom} needs to know of a room. */
export interface Room {
  name: string;
  /** A light or a group of lights; the slider and "Turn all off" go to it. */
  entity?: string;
  /** Or its lights, also instead of the members of `entity`. */
  entities?: string[];
  /** Its scenes; without them those in the areas of the lamps. */
  scenes?: string[];
}

type Hass = HomeAssistant | undefined;

/** The lamps behind these ids: the members of a group, else the light itself. */
export const lampsOf = (hass: Hass, ids: (string | undefined)[]): string[] => [
  ...new Set(
    ids.filter(isLight).flatMap((id) => {
      const members: unknown = hass?.states[id]?.attributes.entity_id;
      return Array.isArray(members)
        ? (members as string[]).filter((member) => hass?.states[member])
        : [id];
    }),
  ),
];

/** How many of these lamps are on, and how bright those are; null when none of them says. */
export function lampsNow(
  hass: Hass,
  lamps: string[],
): { on: number; offline: boolean; pct: number | null } {
  let on = 0;
  let reached = 0;
  const levels: number[] = [];
  lamps.forEach((id) => {
    const st = hass?.states[id];
    if (!st || isUnavail(st)) return;
    reached += 1;
    if (st.state !== "on") return;
    on += 1;
    if (st.attributes.brightness != null) levels.push(brightnessPct(st));
  });
  return {
    on,
    offline: reached === 0,
    pct: levels.length
      ? Math.round(levels.reduce((a, b) => a + b, 0) / levels.length)
      : null,
  };
}

/** When a scene was last turned on, 0 for never. */
export const activatedAt = (st: HassEntity | null | undefined): number => {
  const at = Date.parse(st?.attributes.last_activated || st?.state || "");
  return Number.isNaN(at) ? 0 : at;
};

// The registries are on the object Home Assistant gives a card, not on its type.
interface Registries {
  entities?: Record<
    string,
    { area_id?: string | null; device_id?: string | null }
  >;
  devices?: Record<string, { area_id?: string | null }>;
}

const areaOf = (hass: Hass, id: string): string | null => {
  const { entities, devices } = (hass ?? {}) as unknown as Registries;
  const entry = entities?.[id];
  return entry?.area_id || devices?.[entry?.device_id ?? ""]?.area_id || null;
};

const lamps = (hass: Hass, { entity, entities }: Room): string[] =>
  lampsOf(hass, entities ?? [entity]);

const stateWord = (hass: Hass, st: HassEntity | undefined): string => {
  if (!st || isUnavail(st)) return t(hass, "common.offline");
  if (st.state !== "on") return t(hass, "light_row.off");
  return st.attributes.brightness == null
    ? t(hass, "light_row.on")
    : `${brightnessPct(st)}%`;
};

const SHOWN = 4;

@registerElement("fibbers-room-window")
export class FibbersRoomWindow extends WindowBody<Room> {
  @state() private _all = false;

  private _bar = new SlideBar(this, {
    current: () => {
      const { on, pct } = lampsNow(this.hass, this._lamps());
      return pct ?? (on ? 100 : 0);
    },
    commit: (pct) =>
      setLightBrightness(this.hass, this._target(), Math.round(pct)),
    keyStep: 5,
  });

  private _toggle = entityToggles(this);

  private _lamps(): string[] {
    return lamps(this.hass, this.config);
  }

  private _target(): string | string[] {
    return this.config.entity ?? this.config.entities ?? [];
  }

  private _scenes(): string[] {
    const { hass } = this;
    if (!hass) return [];
    const own = this.config.scenes;
    if (own?.length) return own.filter((id) => hass.states[id]);
    const areas = new Set(
      [...this._lamps(), ...[this._target()].flat()]
        .map((id) => areaOf(hass, id))
        .filter(Boolean),
    );
    return Object.keys(hass.states)
      .filter((id) => id.startsWith("scene.") && areas.has(areaOf(hass, id)))
      .sort((a, b) =>
        friendlyName(hass.states[a]).localeCompare(
          friendlyName(hass.states[b]),
        ),
      );
  }

  private _lamp(id: string): TemplateResult {
    const { hass } = this;
    const st = hass?.states[id];
    const name = friendlyName(st, id);
    const offline = !st || isUnavail(st);
    return row({
      name,
      icon: st?.attributes.icon || "solar:lightbulb-bold-duotone",
      lit: st?.state === "on",
      second: stateWord(hass, st),
      offline: offline ? t(hass, "common.offline") : undefined,
      control: onOff(this._toggle(id, name)),
      onOpen: () => moreInfo(this, id),
      arrow: false,
    });
  }

  private _sceneList(found: string[]): unknown {
    if (!found.length) return nothing;
    const { hass } = this;
    const latest = Math.max(
      ...found.map((id) => activatedAt(hass?.states[id])),
    );
    const one = (id: string): TemplateResult => {
      const st = hass?.states[id];
      const on = latest > 0 && activatedAt(st) === latest;
      return html`<button
        type="button"
        class=${cx(
          type.small,
          "flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-[14px] border px-3 py-1 font-semibold text-ink hover:brightness-110",
          on ? "border-accent bg-accentbg" : "border-line bg-card2",
        )}
        aria-pressed=${on ? "true" : "false"}
        @click=${() => hass?.callService("scene", "turn_on", { entity_id: id })}
      >
        <fib-icon
          class="h-[20px] w-[20px] flex-none [--mdc-icon-size:20px] ${on ? "text-accent" : "text-ink2"}"
          icon=${st?.attributes.icon || "solar:palette-bold-duotone"}
        ></fib-icon>
        <span class="min-w-0 hyphens-auto [overflow-wrap:anywhere]"
          >${friendlyName(st, id)}</span
        >
      </button>`;
    };
    const more = found.length > SHOWN && !this._all;
    return html`<section>
      <h3 class="${type.name} m-0 pb-2 text-ink">${t(hass, "room.scenes")}</h3>
      <div class="grid grid-cols-2 gap-2">
        ${(more ? found.slice(0, SHOWN) : found).map(one)}
      </div>
      ${
        more
          ? button(
              t(hass, "common.show_all", { n: found.length }),
              () => {
                this._all = true;
              },
              { cls: "mt-2 w-full" },
            )
          : nothing
      }
    </section>`;
  }

  protected content(): unknown {
    const { hass, config } = this;
    const found = this._lamps();
    if (!found.length) return empty(t(hass, "room.no_lamps"));
    return html`${
        lampsNow(hass, found).offline
          ? nothing
          : slider({
              bar: this._bar,
              label: t(hass, "light_detail.lamp_brightness", {
                name: config.name,
              }),
            })
      }
      <section>
        <h3 class="${type.name} m-0 pb-1 text-ink">${t(hass, "room.lamps")}</h3>
        <ul>
          ${found.map((id) => this._lamp(id))}
        </ul>
      </section>
      ${this._sceneList(this._scenes())}`;
  }

  protected footer(): unknown {
    const { hass } = this;
    const { on, offline } = lampsNow(hass, this._lamps());
    if (offline) return null;
    return button(
      t(hass, "room.all_off"),
      () =>
        hass?.callService("light", "turn_off", { entity_id: this._target() }),
      { disabled: on === 0 },
    );
  }
}

/** Open the window of a room, or of one lamp as a room of its own. */
export function openRoom(hass: HomeAssistant, room: Room): void {
  const line = (now: HomeAssistant): string | undefined => {
    const found = lamps(now, room);
    if (found.length > 1)
      return t(now, "room.lamps_on", {
        on: lampsNow(now, found).on,
        total: found.length,
      });
    return found.length ? stateWord(now, now.states[found[0]]) : undefined;
  };
  openBody("fibbers-room-window", room, { heading: room.name, line, hass });
}
