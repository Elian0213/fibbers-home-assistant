/* The presentational fragments (template functions) of the light-detail card: the
 * brightness bars, the temperature row, favourites, the colour/warm wheel with its name
 * tags and legend, the lamp list, the room actions, the single-light header and the room
 * header. Each is a pure function over a narrow `LightDetailHost` the element
 * implements. */
import { html, nothing, type TemplateResult } from "lit";

import { type SlideBar, slider } from "@/foundation/slider";
import { onOff, type Toggle } from "@/foundation/switch";
import { type } from "@/foundation/type";
import { t } from "@shared/i18n";
import { activateOnKey, longPress } from "@shared/gestures";
import { friendlyName } from "@shared/util";
import { cx, pressable } from "@/foundation/variants";
import type { HomeAssistant } from "@/types/home-assistant";
import "@shared/icon";

import {
  lampState,
  lampOn,
  lampUnavail,
  lampHasTemp,
  lampHasColor,
  lampColour,
  lampFill,
  swatchColor,
} from "./light-detail-lamps";
import { colourNameKey } from "./light-detail-math";
import { sameFavourite, type Favourite } from "./light-favourites";
import type { WheelController } from "./light-detail-wheel";
import type { BarKey, LightDetailConfig } from "./light-detail";

/**
 * The element-side contract the view functions read. The element implements it;
 * the wheel controller's WheelHost is a subset of the same members.
 */
export interface LightDetailHost {
  hass?: HomeAssistant;
  config: LightDetailConfig;
  wheel: WheelController;
  /** The current lamp set (a room's siblings, else just the one light). */
  lamps(): string[];
  readonly bars: Record<BarKey, SlideBar>;
  /** The switch of a lamp. */
  readonly toggles: (id: string, name: string) => Toggle;
  /** Active-lamp unavailable? */
  unavail(): boolean;
  favourites(): Favourite[];
  /** Apply a favourite to the selected lamp (and its linked lamps). */
  applyFavourite(f: Favourite): void;
  /** Save the selected lamp's current colour as a favourite. */
  saveFavourite(): void;
  /** Forget the favourite at `index`. */
  removeFavourite(index: number): void;
  /** Copy the selected lamp's colour to every lamp in the room. */
  colourAll(): void;
  /** Snapshot the room into a new scene. */
  saveScene(): void;
}

const name = (host: LightDetailHost, id: string): string =>
  friendlyName(lampState(host.hass, id), id);

/** "Bank + Gitaar" for a set of lamps. */
export const joinNames = (host: LightDetailHost, ids: string[]): string =>
  ids.map((id) => name(host, id)).join(" + ");

/** "Oranje", "Warm wit", "Uit" — what a lamp is showing, in words. */
function colourName(host: LightDetailHost, hl: unknown, id: string): string {
  if (lampUnavail(host.hass, id)) return t(hl, "light_detail.offline");
  if (!lampOn(host.hass, id)) return t(hl, "light_detail.off");
  const c = lampColour(host.hass, id);
  return t(hl, c ? `light_detail.${colourNameKey(c)}` : "light_detail.on");
}

function favCss(f: Favourite): string {
  if ("h" in f) return `hsl(${f.h} ${f.s}% 55%)`;
  // Kelvin → the same warm…cool ramp the wheel centre paints.
  if (f.k < 3200) return "#ffb96b";
  if (f.k < 4800) return "#ffe6c2";
  return "#dce8ff";
}

const caption = (label: string): TemplateResult =>
  html`<div class="${type.small} text-ink2 [overflow-wrap:anywhere]">
    ${label}
  </div>`;

/** The warmth of a lamp that only has white. */
export const temperatureBar = (
  host: LightDetailHost,
  label: string,
  text: string,
): TemplateResult =>
  html`<div class="grid gap-1.5">
    ${caption(label)}
    ${slider({
      bar: host.bars.temp,
      label,
      text,
      gradient:
        "linear-gradient(90deg,#ff9838,#ffd9a0,#fff6ea,#e6efff,#bcd2ff)",
    })}
  </div>`;

/**
 * A brightness slider with a caption above it. With `colourOf` the fill takes that lamp's colour
 * (darkened when needed so the printed value stays readable).
 */
export function brightnessBar(
  host: LightDetailHost,
  key: "bri" | "grp",
  label: string,
  colourOf?: string,
): TemplateResult {
  const tint =
    colourOf && lampOn(host.hass, colourOf)
      ? lampFill(host.hass, colourOf)
      : {};
  return html`<div class="grid gap-1.5">
    ${caption(label)} ${slider({ bar: host.bars[key], label, ...tint })}
  </div>`;
}

// One long-press per card for the favourites row, created once so a re-render
// mid-hold (every hass push) can't orphan its timer. `index` is the pressed one.
const favHolds = new WeakMap<
  LightDetailHost,
  { lp: ReturnType<typeof longPress>; index: number }
>();

function favHold(host: LightDetailHost): {
  lp: ReturnType<typeof longPress>;
  index: number;
} {
  let h = favHolds.get(host);
  if (!h) {
    const entry = {
      lp: longPress(() => host.removeFavourite(entry.index)),
      index: -1,
    };
    h = entry;
    favHolds.set(host, h);
  }
  return h;
}

/**
 * The saved colours as round buttons: tap applies, hold removes, the active one
 * is ringed, "+" saves the selected lamp's current colour (whites too).
 */
export function favouritesRow(
  host: LightDetailHost,
  hl: unknown,
): TemplateResult {
  const id = host.config.entity;
  const canColour = lampHasColor(host.hass, id);
  const canTemp = lampHasTemp(host.hass, id);
  const current = lampOn(host.hass, id) ? lampColour(host.hass, id) : null;
  const usable = host
    .favourites()
    .map((f, i) => ({ f, i }))
    .filter(({ f }) => ("k" in f ? canTemp || canColour : canColour));
  const hold = favHold(host);
  const label = (f: Favourite): string =>
    "k" in f
      ? `${t(hl, `light_detail.${colourNameKey(f)}`)} · ${f.k} K`
      : t(hl, `light_detail.${colourNameKey(f)}`);
  return html`<div class="grid gap-1.5">
    ${caption(t(hl, "light_detail.favourites"))}
    <div class="-mx-1 flex flex-wrap gap-1">
      ${usable.map(({ f, i }) => {
        const on = !!current && sameFavourite(current, f);
        return html`<button
          type="button"
          class="flex h-[44px] w-[44px] flex-none items-center justify-center rounded-full ${pressable(
            { hover: "none" },
          )}"
          aria-label=${label(f)}
          aria-pressed=${on ? "true" : "false"}
          @pointerdown=${(e: PointerEvent) => {
            hold.index = i;
            hold.lp.down(e);
          }}
          @pointermove=${(e: PointerEvent) => hold.lp.move(e)}
          @pointerup=${() => hold.lp.up()}
          @pointercancel=${() => hold.lp.up()}
          @click=${() => !hold.lp.fired && host.applyFavourite(f)}
        >
          <span
            class="${cx(
              "block h-8 w-8 rounded-full border border-[rgba(0,0,0,.25)] shadow-[0_1px_3px_rgba(0,0,0,.35)] transition-transform active:scale-90",
              on && "ring-2 ring-accent ring-offset-2 ring-offset-card",
            )}"
            style="background:${favCss(f)}"
          ></span>
        </button>`;
      })}
      <button
        type="button"
        class="flex h-[44px] w-[44px] flex-none items-center justify-center rounded-full disabled:opacity-40"
        aria-label=${t(hl, "light_detail.save_favourite")}
        ?disabled=${!current}
        @click=${() => host.saveFavourite()}
      >
        <span
          class="flex h-8 w-8 items-center justify-center rounded-full border border-dashed border-muted text-ink2"
        >
          <fib-icon
            class="h-4 w-4 [--mdc-icon-size:16px]"
            icon="solar:add-circle-bold-duotone"
          ></fib-icon>
        </span>
      </button>
    </div>
  </div>`;
}

/**
 * One wheel: colour lamps by hue/saturation, warm-only lamps by kelvin radius,
 * warm-white centre; each on lamp (or linked set) is a draggable marker. In a room
 * every marker carries a name tag. A one-line legend sits underneath.
 */
export function wheelDisc(host: LightDetailHost, hl: unknown): TemplateResult {
  const { wheel } = host;
  const lamps = wheel.wheelLamps();
  const disabled = !lamps.length;
  const active = host.config.entity;
  const room = host.lamps().length > 1;
  let activeText = "";
  if (wheel.isWarm(active)) {
    activeText = `${Math.round(wheel.dispK(active) || 0)} K`;
  } else {
    const [ah, as] = wheel.dispHs(active);
    activeText = `${Math.round(ah)}°, ${Math.round(as)}%`;
  }
  // The wheel is a 2D hue/saturation picker, not a linear slider, so it carries
  // aria-valuetext (e.g. "210°, 80%") rather than a single aria-valuenow. The disc
  // is a DONUT: an outer colour ring (`.fib-wheel-ring`, masked to a hole in CSS)
  // around a warm-white centre (`.fib-wheel-center`); both are decorative and
  // pointer-transparent so the container keeps every touch handler unchanged.
  // eslint-disable-next-line lit-a11y/role-has-required-aria-attrs
  const disc = html`<div
    class="fib-wheel relative mx-auto aspect-square w-full touch-none
             select-none rounded-full ${
               disabled ? "pointer-events-none opacity-40" : "cursor-pointer"
             }"
    role="slider"
    tabindex=${disabled ? -1 : 0}
    aria-label=${t(hl, "light_detail.colour")}
    aria-valuetext=${activeText}
    aria-disabled=${disabled ? "true" : "false"}
    @pointerdown=${wheel.drag.down}
    @pointermove=${wheel.drag.move}
    @pointerup=${wheel.drag.up}
    @pointercancel=${wheel.drag.cancel}
    @lostpointercapture=${wheel.drag.lost}
    @keydown=${wheel.onKey}
  >
    <div
      class="fib-wheel-ring ${wheel.isWarmDrag() ? "is-dim" : ""}"
      aria-hidden="true"
    ></div>
    <div class="fib-wheel-center" aria-hidden="true"></div>
    ${wheel.units().map((u) => {
      const p = wheel.unitXY(u);
      const isActive = u.members.includes(active);
      const icon =
        (lampState(host.hass, u.rep)?.attributes.icon as string) ||
        "solar:lightbulb-bold-duotone";
      return html`<div
        class="fib-node pointer-events-none absolute flex items-center justify-center
                 rounded-full border shadow-[0_2px_6px_rgba(0,0,0,.55)]
                 ${
                   isActive
                     ? "fib-node--active h-9 w-9 border-2 border-accent"
                     : "h-8 w-8 border-[rgba(0,0,0,.35)]"
                 }
                 ${wheel.isDragging(u.rep) ? "fib-node--dragging" : ""}"
        style="left:${p.x}%;top:${p.y}%;background:${swatchColor(
          host.hass,
          u.rep,
        )}"
      >
        <fib-icon
          class="h-4 w-4 [--mdc-icon-size:16px] text-white
                   drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
          icon=${icon}
        ></fib-icon>
        ${
          room
            ? html`<span
                class="fib-tag ${isActive ? "is-active" : ""}"
                aria-hidden="true"
                >${joinNames(host, u.members)}</span
              >`
            : nothing
        }
      </div>`;
    })}
  </div>`;
  return html`<div class="grid gap-2">
    ${disc}
    <p class="${type.small} text-center text-ink2">
      ${t(hl, "light_detail.wheel_legend")}
    </p>
  </div>`;
}

/**
 * The lamps as a vertical list: colour dot (hollow when off), name, "<kleur> ·
 * 62%", and a switch. Selecting a row focuses that lamp on the wheel (and its
 * linked lamps); tapping the selected row again peels it out to edit alone.
 */
export function lampList(host: LightDetailHost, hl: unknown): TemplateResult {
  const active = host.config.entity;
  const linked = new Set(host.wheel.membersOf(active));
  const lamps = host.lamps();
  return html`<div
    class="lamp-list ${lamps.length > 4 ? "is-scroll fib-scroll" : ""}"
    role="list"
  >
    ${lamps.map((id) => {
      const on = lampOn(host.hass, id);
      const unavail = lampUnavail(host.hass, id);
      const nm = name(host, id);
      const isActive = id === active;
      const st = lampState(host.hass, id);
      const pct =
        on && st?.attributes.brightness != null
          ? ` · ${Math.round((Number(st.attributes.brightness) / 255) * 100)}%`
          : "";
      let tone = "border-transparent";
      if (isActive) tone = "border-accent bg-accentbg";
      else if (linked.has(id)) tone = "border-accentline";
      // Button-underlay: the select button fills the row behind pointer-events-none
      // content; the switch re-enables its own pointer events on top.
      return html`<div
        class="relative flex min-h-[60px] items-center gap-3 rounded-[12px] border py-1 pl-3 pr-1 transition-colors ${tone}"
        role="listitem"
      >
        <button
          type="button"
          class="absolute inset-0 cursor-pointer rounded-[12px] ${pressable({
            hover: "tint",
          })}"
          aria-pressed=${isActive ? "true" : "false"}
          aria-label=${nm}
          @click=${() => host.wheel.focusOrSolo(id)}
          @keydown=${activateOnKey(() => host.wheel.focusOrSolo(id))}
        ></button>
        <span
          class="${cx(
            "pointer-events-none relative h-4 w-4 flex-none rounded-full",
            on ? "shadow-[0_0_0_1px_rgba(0,0,0,.25)]" : "border-2 border-muted",
          )}"
          style=${on ? `background:${swatchColor(host.hass, id)}` : nothing}
        ></span>
        <span class="pointer-events-none relative min-w-0 flex-1">
          <span class="${type.name} block text-ink [overflow-wrap:anywhere]"
            >${nm}</span
          >
          <span
            class="${cx(
              type.small,
              "block",
              unavail ? "font-semibold text-amber" : "text-ink2",
            )}"
            >${colourName(host, hl, id)}${pct}</span
          >
        </span>
        ${
          unavail
            ? nothing
            : html`<span class="relative flex items-center"
                >${onOff(host.toggles(id, nm))}</span
              >`
        }
      </div>`;
    })}
  </div>`;
}

/** "Alles deze kleur" and "Bewaar als scène" as a full-width pair of 44px buttons. */
export function roomActions(
  host: LightDetailHost,
  hl: unknown,
): TemplateResult {
  const btn = (label: string, icon: string, onClick: () => void) =>
    html`<button
      type="button"
      class="${type.small} flex min-h-[48px] min-w-0 items-center justify-center gap-1.5 rounded-[14px] border border-line bg-card2 px-2 font-semibold text-ink ${pressable(
        { hover: "bright" },
      )}"
      @click=${onClick}
    >
      <fib-icon
        class="h-4 w-4 flex-none [--mdc-icon-size:16px]"
        icon=${icon}
      ></fib-icon>
      <span class="min-w-0 [overflow-wrap:anywhere]">${label}</span>
    </button>`;
  const on = lampOn(host.hass, host.config.entity);
  return html`<div class="room-actions">
    ${
      on
        ? btn(
            t(hl, "light_detail.colour_all"),
            "solar:palette-2-bold-duotone",
            () => host.colourAll(),
          )
        : html`<span></span>`
    }
    ${btn(t(hl, "light_detail.save_scene"), "solar:bookmark-bold-duotone", () =>
      host.saveScene(),
    )}
  </div>`;
}

/** Single-light header — icon glowing in the lamp's colour, name, state, power. */
export function renderHeader(
  host: LightDetailHost,
  hl: unknown,
  on: boolean,
): TemplateResult {
  const cfg = host.config;
  const st = lampState(host.hass, cfg.entity);
  const unavail = host.unavail();
  const title = cfg.name || friendlyName(st, cfg.entity);
  const icon =
    cfg.icon || (st && st.attributes.icon) || "solar:lightbulb-bold-duotone";
  let subtitle: string;
  if (unavail) subtitle = t(hl, "light_detail.offline");
  else if (on) subtitle = colourName(host, hl, cfg.entity);
  else subtitle = t(hl, "light_detail.off");
  const glow = on ? swatchColor(host.hass, cfg.entity) : null;

  return html`<div class="flex items-center gap-3">
    <div
      class="${cx(
        "flex h-[44px] w-[44px] flex-none items-center justify-center rounded-[14px] transition-shadow",
        !glow && "bg-card2 text-ink2",
      )}"
      style=${
        glow
          ? `color:${glow};background:color-mix(in srgb, ${glow} 18%, transparent);box-shadow:0 0 18px color-mix(in srgb, ${glow} 55%, transparent)`
          : nothing
      }
    >
      <fib-icon
        class="h-[24px] w-[24px] [--mdc-icon-size:24px]"
        icon=${icon}
      ></fib-icon>
    </div>
    <div class="min-w-0 flex-1">
      <div class="${type.name} text-ink [overflow-wrap:anywhere]">${title}</div>
      <div
        class="${cx(type.small, unavail ? "font-semibold text-amber" : "text-ink2")}"
      >
        ${subtitle}
      </div>
    </div>
    ${
      unavail
        ? nothing
        : onOff(host.toggles(cfg.entity, t(hl, "light_detail.power")))
    }
  </div>`;
}

/** The room's name and how many lamps are on; in a window its title has the name. */
export function renderRoomBar(
  host: LightDetailHost,
  hl: unknown,
): TemplateResult {
  const cfg = host.config;
  const lamps = host.lamps();
  const on = lamps.filter((id) => lampOn(host.hass, id)).length;
  return html`<div>
    ${
      cfg.in_window
        ? nothing
        : html`<h2 class="${type.heading} text-ink [overflow-wrap:anywhere]">
            ${cfg.groupName || cfg.title || t(hl, "light_detail.lights")}
          </h2>`
    }
    <div class="${type.small} text-ink2">
      ${t(hl, "light_detail.n_on", { on, total: lamps.length })}
    </div>
  </div>`;
}
