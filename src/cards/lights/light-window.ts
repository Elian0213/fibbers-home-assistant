/* The light window: the wheel, the brightness, the saved colors and the scenes, for one lamp or
 * for a room. In a room the buttons on top choose what the rest is about. */
import { css, html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerElement } from "@core/register";
import { showToast } from "@core/toast";
import { button, choice } from "@/foundation/button";
import { glyph } from "@/foundation/glyph";
import { SlideBar, slider } from "@/foundation/slider";
import { status } from "@/foundation/status";
import { noAnswer, onOff, Toggle } from "@/foundation/switch";
import { type } from "@/foundation/type";
import { cx } from "@/foundation/variants";
import { openBody, WindowBody } from "@/foundation/window-body";
import { setLightBrightness } from "@shared/actions";
import { hsToRgb } from "@shared/color";
import { longPress } from "@shared/gestures";
import { t } from "@shared/i18n";
import { areaIdOf, friendlyName, isUnavail } from "@shared/util";
import type { HomeAssistant } from "@/types/home-assistant";

import { activatedAt, dims, lampsNow, lampsOf, swatchColor } from "./lamps";
import {
  addFavourite,
  DEFAULT_ENTITY,
  DEFAULT_FAVOURITES,
  type Favourite,
  loadLocal,
  parseFavourites,
  removeFavourite,
  sameFavourite,
  saveLocal,
  serializeFavourites,
} from "./light-favourites";
import { LightWheel, type Shade, type WheelHost } from "./light-wheel";
import { type WheelKind, wheelImage } from "./wheel-image";
import { colourNameKey } from "./wheel-math";

/** What the window is about. */
export interface Lights {
  name: string;
  /** A light or a group of lights. */
  entity?: string;
  /** Or its lights, also instead of the members of `entity`. */
  entities?: string[];
  /** Its scenes; without them those in the areas of the lamps. */
  scenes?: string[];
  /** The input_text with the saved colors, for every device in the house. */
  favourites_entity?: string;
}

const SCENES = 4;

const shadeCss = (shade: Shade): string => {
  if ("h" in shade)
    return `rgb(${hsToRgb(shade.h, shade.s).map(Math.round).join(",")})`;
  if (shade.k < 2500) return "#ffb163";
  if (shade.k < 3200) return "#ffd9a0";
  return shade.k < 4800 ? "#fff6ea" : "#dce8ff";
};

const lampsIn = (
  hass: HomeAssistant | undefined,
  { entity, entities }: Lights,
): string[] => lampsOf(hass, entities ?? [entity]);

@registerElement("fibbers-light-window")
export class FibbersLightWindow
  extends WindowBody<Lights>
  implements WheelHost
{
  static styles = [
    ...WindowBody.styles,
    css`
      .wheel {
        --block: calc(100% / 34);
        background-size: 100% 100%;
        image-rendering: pixelated;
      }
      /* The lines between the blocks, in the color of the window. */
      .wheel::after {
        content: "";
        position: absolute;
        inset: 0;
        background:
          linear-gradient(var(--color-card) 1px, transparent 0) 0 0 / 100%
            var(--block),
          linear-gradient(90deg, var(--color-card) 1px, transparent 0) 0 0 /
            var(--block) 100%;
      }
      .marker {
        transform: translate(-50%, -50%);
        transition:
          left 0.4s,
          top 0.4s;
      }
      .marker.moves {
        transition: none;
      }
      @media (prefers-reduced-motion: reduce) {
        .marker {
          transition: none;
        }
      }
    `,
  ];

  /** The lamp that is chosen; without one all of them. */
  @state() private _picked?: string;

  @state() private _allScenes = false;

  /** The saved colors of this browser, when no input_text has them. */
  @state() private _local = loadLocal();

  private _wheel = new LightWheel(this);

  private _bar = new SlideBar(this, {
    current: () => {
      const { on, pct } = lampsNow(this.hass, this.targets());
      return pct ?? (on ? 100 : 0);
    },
    commit: (pct) =>
      setLightBrightness(this.hass, this._reached(), Math.round(pct)),
    keyStep: 5,
  });

  private _power = new Toggle(this, {
    name: () => this._name(),
    current: () => lampsNow(this.hass, this.targets()).on > 0,
    set: (on) =>
      this.hass?.callService("light", on ? "turn_on" : "turn_off", {
        entity_id: this._reached(),
      }),
    failed: () => noAnswer(this.hass, this._name()),
  });

  private _pressed = -1;

  private _hold = longPress(() => this._remove(this._pressed));

  // A refusal shows by itself: the light stays as it was.
  private _ask(domain: string, service: string, data: object): void {
    Promise.resolve(this.hass?.callService(domain, service, { ...data })).catch(
      () => {},
    );
  }

  /** For the wheel: one lamp to a color or a white. */
  call(data: Record<string, unknown>, id: string): void {
    this._ask("light", "turn_on", { entity_id: id, ...data });
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._hold.up();
  }

  private _lamps(): string[] {
    return lampsIn(this.hass, this.config);
  }

  /** The lamps the wheel and the slider are about. */
  targets(): string[] {
    const lamps = this._lamps();
    return this._picked && lamps.includes(this._picked)
      ? [this._picked]
      : lamps;
  }

  private _each(): string[] {
    return this.targets().filter((id) => !isUnavail(this.hass?.states[id]));
  }

  /** What to switch: a group whose lamps all answer is told as one, so they change together. */
  private _reached(): string | string[] {
    const { entity, entities } = this.config;
    const each = this._each();
    const whole = !this._picked && each.length === this._lamps().length;
    return entity && !entities?.length && whole ? entity : each;
  }

  private _name(): string {
    const id = this._picked;
    return id ? friendlyName(this.hass?.states[id], id) : this.config.name;
  }

  private _pick(id?: string): void {
    this._bar.settle();
    this._power.settle();
    this._picked = id;
  }

  // --- what it's about -------------------------------------------------------------

  private _choose(lamps: string[]): TemplateResult {
    const { hass } = this;
    const one = (id?: string): TemplateResult => {
      const on = this._picked === id;
      const lit = id && hass?.states[id]?.state === "on";
      return html`<button
        type="button"
        class=${cx(
          type.small,
          "flex min-h-11 cursor-pointer items-center gap-1.5 rounded-box border px-2.5 font-semibold hover:brightness-110",
          on
            ? "border-mint bg-mintbg text-mint"
            : "border-line bg-card2 text-ink",
        )}
        aria-pressed=${on ? "true" : "false"}
        @click=${() => this._pick(id)}
      >
        ${
          id
            ? html`<span
                class="size-3 flex-none rounded-inner ${lit ? "" : "border-2 border-bar"}"
                style=${lit ? `background:${swatchColor(hass, id)}` : nothing}
              ></span>`
            : nothing
        }
        ${id ? friendlyName(hass?.states[id], id) : t(hass, "light.all")}
      </button>`;
    };
    return html`<div
      class="flex flex-wrap gap-2"
      role="group"
      aria-label=${t(hass, "room.lamps")}
    >
      ${one()} ${lamps.map((id) => one(id))}
    </div>`;
  }

  // --- the wheel -------------------------------------------------------------------

  private _colorWords(shade: Shade): string {
    return t(this.hass, `light_detail.${colourNameKey(shade)}`);
  }

  /** What the wheel shows, in words: a bold part and the rest. */
  private _words(): [string, string] {
    const { hass } = this;
    const found = this._wheel.markers();
    if (lampsNow(hass, this.targets()).offline)
      return [t(hass, "light.dead"), t(hass, "light.dead_help")];
    if (!lampsNow(hass, this.targets()).on)
      return [t(hass, "light.off"), t(hass, "light.touch")];
    // On, in a white or a level that has no place on the wheel.
    if (!found.length) return [t(hass, "light_row.on"), ""];
    if (found.length > 1) return [t(hass, "light.different"), ""];
    const [{ shade }] = found;
    return [this._colorWords(shade), "k" in shade ? `${shade.k} K` : ""];
  }

  private _disc(kind: WheelKind): TemplateResult {
    const { hass } = this;
    const { on, offline } = lampsNow(hass, this.targets());
    const [bold, rest] = this._words();
    const { drag, key } = this._wheel;
    const many = this.targets().length > 1;

    return html`<div class="grid justify-items-center gap-3">
      <div
        class=${cx(
          "relative aspect-square w-full max-w-[272px] touch-none select-none rounded-full",
          offline ? "pointer-events-none opacity-25" : "cursor-pointer",
          !on && !offline && "opacity-40",
        )}
        role="slider"
        tabindex=${offline ? -1 : 0}
        aria-label=${t(hass, "light.keys", { name: this._name(), color: bold.replace(/\.$/, "") })}
        aria-valuenow="0"
        aria-valuetext=${`${bold} ${rest}`.trim()}
        aria-disabled=${offline ? "true" : nothing}
        @pointerdown=${drag.down}
        @pointermove=${drag.move}
        @pointerup=${drag.up}
        @pointercancel=${drag.cancel}
        @lostpointercapture=${drag.lost}
        @keydown=${key}
      >
        <span
          class="wheel pointer-events-none absolute inset-0"
          style="background-image:${wheelImage(kind)}"
        ></span>
        ${this._wheel.markers().map(
          ({ lamps, shade, x, y }) =>
            html`<span
              class="marker ${lamps.some(this._wheel.moves) ? "moves" : ""} ${type.small} pointer-events-none absolute flex size-[34px] items-center justify-center rounded-box border-4 border-bg font-bold leading-none text-bg outline-2 outline-ink"
              style="left:${x}%;top:${y}%;background:${shadeCss(shade)}"
              aria-hidden="true"
              >${
                many
                  ? lamps
                      .map((id) => friendlyName(hass?.states[id], id).charAt(0))
                      .slice(0, 2)
                      .join("")
                  : nothing
              }</span
            >`,
        )}
      </div>
      <p class="${type.small} m-0 text-center text-muted" role="status">
        <b class="font-semibold text-ink ${offline ? "block" : ""}">${bold}</b>
        ${rest}
      </p>
    </div>`;
  }

  // --- brightness --------------------------------------------------------------------

  private _brightness(): TemplateResult {
    const { hass } = this;
    const { on } = lampsNow(hass, this.targets());
    return html`<div class="flex items-center justify-between gap-3">
      ${
        dims(hass, this.targets())
          ? html`<div class="min-w-0 flex-1">
              ${slider({
                bar: this._bar,
                label: t(hass, "light.brightness", { name: this._name() }),
                text:
                  on || this._bar.value ? undefined : t(hass, "light_row.off"),
                tall: true,
              })}
            </div>`
          : html`<span class="${type.name} text-ink">${this._name()}</span>`
      }
      ${onOff(this._power)}
    </div>`;
  }

  // --- saved colors --------------------------------------------------------------------

  private _savedIn(): string | undefined {
    const id = this.config.favourites_entity ?? DEFAULT_ENTITY;
    return this.hass?.states[id] ? id : undefined;
  }

  private _saved(): Favourite[] {
    const id = this._savedIn();
    const found = id
      ? parseFavourites(this.hass?.states[id].state)
      : this._local;
    return found ?? DEFAULT_FAVOURITES;
  }

  private _keep(list: Favourite[]): void {
    const id = this._savedIn();
    if (id)
      this._ask("input_text", "set_value", {
        entity_id: id,
        value: serializeFavourites(list),
      });
    else {
      saveLocal(list);
      this._local = list;
    }
  }

  /** Forget one, with the way back. */
  private _remove(index: number): void {
    const before = this._saved();
    this._keep(removeFavourite(before, index));
    showToast({
      message: t(this.hass, "light.removed"),
      action: {
        label: t(this.hass, "common.undo"),
        run: () => this._keep(before),
      },
    });
  }

  private _colors(kind: WheelKind): TemplateResult {
    const { hass } = this;
    const found = this._wheel.markers();
    const now = found.length === 1 ? found[0].shade : undefined;
    const square =
      "flex size-11 flex-none cursor-pointer items-center justify-center rounded-box disabled:opacity-40";
    return html`<section>
      <h3 class="${type.small} m-0 font-semibold text-muted">
        ${t(hass, "light.saved")}
      </h3>
      <div class="-mx-1.5 mt-1.5 flex flex-wrap gap-1">
        ${this._saved().map((shade, i) => {
          // A lamp with only white can't show a color.
          if (kind === "white" && "h" in shade) return nothing;
          const on = !!now && sameFavourite(now, shade);
          return html`<button
            type="button"
            class=${square}
            aria-label=${`${this._colorWords(shade)}${"k" in shade ? ` ${shade.k} K` : ""}`}
            aria-pressed=${on ? "true" : "false"}
            @pointerdown=${(e: PointerEvent) => {
              this._pressed = i;
              this._hold.down(e);
            }}
            @pointermove=${this._hold.move}
            @pointerup=${this._hold.up}
            @pointercancel=${this._hold.up}
            @click=${() =>
              !this._hold.fired && this._wheel.apply(this._each(), shade)}
          >
            <span
              class="size-[30px] rounded-box ${on ? "outline-2 outline-offset-2 outline-mint" : ""}"
              style="background:${shadeCss(shade)}"
            ></span>
          </button>`;
        })}
        <button
          type="button"
          class=${square}
          aria-label=${t(hass, "light.save")}
          ?disabled=${!now}
          @click=${() => now && this._keep(addFavourite(this._saved(), now))}
        >
          <span
            class="flex size-[30px] items-center justify-center rounded-box border-2 border-dashed border-bar2 text-muted"
            >${glyph("plus", 14)}</span
          >
        </button>
      </div>
    </section>`;
  }

  // --- scenes ----------------------------------------------------------------------------

  private _scenes(): string[] {
    const { hass } = this;
    const { scenes, entity } = this.config;
    if (!hass) return [];
    if (scenes?.length) return scenes.filter((id) => hass.states[id]);
    const areas = new Set(
      [...this._lamps(), entity ?? ""]
        .map((id) => areaIdOf(hass, id))
        .filter(Boolean),
    );
    return Object.keys(hass.states)
      .filter((id) => id.startsWith("scene.") && areas.has(areaIdOf(hass, id)))
      .sort((a, b) =>
        friendlyName(hass.states[a]).localeCompare(
          friendlyName(hass.states[b]),
        ),
      );
  }

  private _sceneButtons(found: string[]): TemplateResult {
    const { hass } = this;
    const at = (id: string): number => activatedAt(hass?.states[id]);
    const last = Math.max(...found.map(at));
    const more = found.length > SCENES && !this._allScenes;
    return html`<section>
      <h3 class="${type.small} m-0 pb-2 font-semibold text-muted">
        ${t(hass, "room.scenes")}
      </h3>
      ${choice(
        (more ? found.slice(0, SCENES) : found).map((id) => ({
          label: friendlyName(hass?.states[id], id),
          on: last > 0 && at(id) === last,
          onTap: () => this._ask("scene", "turn_on", { entity_id: id }),
        })),
        { grid: "grid-cols-2" },
      )}
      ${
        more
          ? button(
              t(hass, "common.show_all", { n: found.length }),
              () => {
                this._allScenes = true;
              },
              { outline: true, expanded: false, cls: "mt-2 w-full" },
            )
          : nothing
      }
    </section>`;
  }

  protected content(): unknown {
    const { hass } = this;
    const lamps = this._lamps();
    if (!lamps.length)
      return status(hass, {
        kind: "empty",
        title: t(hass, "room.no_lamps"),
        within: true,
      });
    const { kind } = this._wheel;
    const { offline } = lampsNow(hass, this.targets());
    const scenes = this._scenes();
    const dead = html`<p
      class="${type.small} m-0 text-center text-muted"
      role="status"
    >
      <b class="block font-semibold text-ink">${t(hass, "light.dead")}</b>
      ${t(hass, "light.dead_help")}
    </p>`;
    return html`<div class="@container grid grid-cols-1 gap-[18px]">
      ${lamps.length > 1 ? this._choose(lamps) : nothing}
      <div
        class=${cx(
          "grid grid-cols-1 gap-[18px]",
          kind &&
            "@min-[620px]:grid-cols-[272px_minmax(0,1fr)] @min-[620px]:gap-8",
        )}
      >
        ${kind ? this._disc(kind) : nothing}
        ${!kind && offline ? dead : nothing}
        <div class="grid grid-cols-1 content-start gap-[18px]">
          ${offline ? nothing : this._brightness()}
          ${kind && !offline ? this._colors(kind) : nothing}
          ${scenes.length ? this._sceneButtons(scenes) : nothing}
        </div>
      </div>
    </div>`;
  }
}

/** Open the light window, for one lamp or for a room. */
export function openLights(hass: HomeAssistant, lights: Lights): void {
  const line = (now: HomeAssistant): string | undefined => {
    const lamps = lampsIn(now, lights);
    const { on, offline, pct } = lampsNow(now, lamps);
    if (!lamps.length) return undefined;
    if (offline) return t(now, "common.offline");
    if (lamps.length > 1)
      return t(now, "room.lamps_on", { on, total: lamps.length });
    if (!on) return t(now, "light_row.off");
    return pct == null
      ? t(now, "light_row.on")
      : t(now, "light.on_at", { pct });
  };
  openBody("fibbers-light-window", lights, {
    heading: lights.name,
    line,
    attention: (now) => lampsNow(now, lampsIn(now, lights)).offline,
    hass,
    entity: lights.entity,
    wide: true,
  });
}
