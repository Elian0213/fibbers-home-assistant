/* The wheel of the light window: which lamps have a marker and where, and what a finger or the
 * arrow keys do to them. Lamps with the same color share a marker, so nothing is stored. */
import type { ReactiveController, ReactiveControllerHost } from "lit";

import { pointerDrag, type PointerDragHandlers } from "@shared/gestures";
import { clamp, debounce } from "@shared/util";
import type { HomeAssistant } from "@/types/home-assistant";

import {
  lampColour,
  lampHasColor,
  lampHasTemp,
  lampKRange,
  lampOn,
  lampUnavail,
} from "./lamps";
import {
  colourXY,
  hueToKelvin,
  RING_IN,
  RING_OUT,
  STRIP_HI,
  STRIP_LO,
  warmFrac,
} from "./wheel-math";
import type { WheelKind } from "./wheel-image";
import { type Favourite, sameFavourite } from "./light-favourites";

/** White, or a color. */
export type Shade = Favourite;

// In percent of the wheel. Between these the white goes from warm to cool.
const WHITE_WIDTH = { color: 34, white: 82 };
const MIDDLE = 25; // the radius of the white middle
const SNAP_PX = 20;
const SEND_MS = 110;
/** Keys within this time are about the same lamps. */
const KEYS_MS = 3000;
/** So long the marker stays where it was dropped, if the lamp doesn't say. */
const HOLD_MS = 8000;

export interface WheelHost extends ReactiveControllerHost {
  hass?: HomeAssistant;
  /** The lamps it's about. */
  targets(): string[];
  /** `light.turn_on` for one lamp. */
  call(data: Record<string, unknown>, id: string): void;
}

/** Lamps with the same color, and where they are on the wheel, in percent. */
interface Marker {
  lamps: string[];
  shade: Shade;
  x: number;
  y: number;
}

export class LightWheel implements ReactiveController {
  readonly drag: PointerDragHandlers;

  private _held = new Map<
    string,
    { shade: Shade; before: string; until: number }
  >();

  /** The lamps under the finger. */
  private _moving: string[] = [];

  private _shade?: Shade;

  /** What the keys were changing, and when: a lamp they pass on the way stays as it is. */
  private _keyed = { lamps: [] as string[], at: 0 };

  // It skips what it just sent, so it needs the shade itself.
  private _later = debounce((_shade: Shade) => this._send(), SEND_MS);

  constructor(private _host: WheelHost) {
    this.drag = pointerDrag({
      start: (e) => this._start(e),
      move: (e) => this._move(e),
      end: (e) => this._end(e),
    });
    _host.addController(this);
  }

  hostDisconnected(): void {
    this._later.cancel();
  }

  /** The lamps with a color or a white to choose, also those that are off. */
  private get _lamps(): string[] {
    const { hass } = this._host;
    return this._host
      .targets()
      .filter((id) => lampHasColor(hass, id) || lampHasTemp(hass, id));
  }

  /** The ring with white in it, only white, or no wheel. */
  get kind(): WheelKind | null {
    const lamps = this._lamps;
    if (!lamps.length) return null;
    return lamps.some((id) => lampHasColor(this._host.hass, id))
      ? "color"
      : "white";
  }

  /** What a lamp shows, or what it was just asked. */
  shadeOf(id: string): Shade | null {
    if (this._shade && this._moving.includes(id)) return this._shade;
    const now = lampColour(this._host.hass, id);
    const held = this._held.get(id);
    if (!held) return now;
    // Close is not enough: one press of a key is close to what it was.
    const arrived =
      now &&
      JSON.stringify(now) !== held.before &&
      // A lamp without white makes it of its colors, and answers with a color.
      (("k" in held.shade && !lampHasTemp(this._host.hass, id)) ||
        sameFavourite(now, held.shade));
    if (arrived || Date.now() > held.until) {
      this._held.delete(id);
      return now;
    }
    return held.shade;
  }

  moves = (id: string): boolean => this._moving.includes(id);

  markers(without: string[] = []): Marker[] {
    const found: Marker[] = [];
    this._lamps.forEach((id) => {
      if (without.includes(id)) return;
      const shade = this.shadeOf(id);
      if (!shade || !(lampOn(this._host.hass, id) || this.moves(id))) return;
      const same = found.find((m) => sameFavourite(m.shade, shade));
      if (same) same.lamps.push(id);
      else found.push({ lamps: [id], shade, ...this._place(shade) });
    });
    return found;
  }

  private get _whiteWidth(): number {
    return WHITE_WIDTH[this.kind ?? "white"];
  }

  private _place(shade: Shade): { x: number; y: number } {
    if ("h" in shade) return colourXY(shade.h, shade.s);
    const width = this._whiteWidth;
    return { x: 50 - width / 2 + warmFrac(shade.k) * width, y: 50 };
  }

  /** The white or the color at this place of the wheel. */
  private _shadeAt(e: PointerEvent): Shade {
    const box = (e.currentTarget as Element).getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * 100 - 50;
    const y = ((e.clientY - box.top) / box.height) * 100 - 50;
    const out = Math.hypot(x, y);
    if (this.kind === "white" || out < MIDDLE) {
      const part = clamp(x / this._whiteWidth + 0.5, 0, 1);
      return { k: Math.round(STRIP_LO + part * (STRIP_HI - STRIP_LO)) };
    }
    const part = clamp((out - RING_IN) / (RING_OUT - RING_IN), 0, 1);
    return {
      h: Math.round((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360,
      s: Math.round(part * 100),
    };
  }

  /** Ask this of these lamps, each what it can. */
  apply(lamps: string[], shade: Shade): void {
    const { hass } = this._host;
    lamps.forEach((id) => {
      const inColor = "h" in shade && lampHasColor(hass, id);
      if (inColor) {
        this._hold(id, shade);
        this._host.call({ hs_color: [shade.h, shade.s] }, id);
        return;
      }
      const k = "k" in shade ? shade.k : hueToKelvin(shade.h, shade.s);
      const white = Math.round(clamp(k, ...lampKRange(hass, id)));
      this._hold(id, { k: white });
      this._host.call({ color_temp_kelvin: white }, id);
    });
    this._host.requestUpdate();
  }

  private _hold(id: string, shade: Shade): void {
    this._held.set(id, {
      shade,
      before: JSON.stringify(lampColour(this._host.hass, id)),
      until: Date.now() + HOLD_MS,
    });
  }

  private _send(): void {
    if (this._shade) this.apply(this._moving, this._shade);
  }

  private _reached(): string[] {
    return this._lamps.filter((id) => !lampUnavail(this._host.hass, id));
  }

  private _distance(e: PointerEvent, { x, y }: Marker): number {
    const box = (e.currentTarget as Element).getBoundingClientRect();
    return Math.hypot(
      e.clientX - box.left - (x / 100) * box.width,
      e.clientY - box.top - (y / 100) * box.height,
    );
  }

  private _nearest(e: PointerEvent, markers: Marker[]): Marker | undefined {
    return [...markers].sort(
      (a, b) => this._distance(e, a) - this._distance(e, b),
    )[0];
  }

  // The nearest marker; when every lamp is off all of them, and that turns them on.
  private _start(e: PointerEvent): boolean {
    this._keyed.at = 0;
    this._moving = this._nearest(e, this.markers())?.lamps ?? this._reached();
    if (!this._moving.length) return false;
    this._move(e);
    return true;
  }

  private _move(e: PointerEvent): void {
    this._shade = this._shadeAt(e);
    this._later(this._shade);
    this._host.requestUpdate();
  }

  // Dropped on another marker it takes exactly that color, so they are one from then on.
  private _end(e: PointerEvent | null): void {
    this._later.cancel();
    if (e) {
      this._shade = this._shadeAt(e);
      const near = this._nearest(e, this.markers(this._moving));
      if (near && this._distance(e, near) <= SNAP_PX) this._shade = near.shade;
      this._send();
    }
    this._moving = [];
    this._shade = undefined;
    this._host.requestUpdate();
  }

  /** The arrow keys: left and right the color, up and down how strong. Of one marker, as a finger. */
  key = (e: KeyboardEvent): void => {
    const way = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, 1],
      ArrowDown: [0, -1],
    }[e.key];
    if (!way) return;
    e.preventDefault();
    const at = Date.now();
    if (e.repeat && at - this._keyed.at < SEND_MS) return;
    const [marker] = this.markers();
    const reached = this._reached();
    const same =
      at - this._keyed.at < KEYS_MS &&
      this._keyed.lamps.some((id) => reached.includes(id));
    const lamps = same
      ? this._keyed.lamps.filter((id) => reached.includes(id))
      : (marker?.lamps ?? reached);
    if (!lamps.length) return;
    this._keyed = { lamps, at };
    const now = this.shadeOf(lamps[0]) ?? { k: 2700 };
    this.apply(lamps, this._next(now, way, e.shiftKey));
  };

  private _next(now: Shade, [x, y]: number[], far: boolean): Shade {
    if ("k" in now) {
      if (y > 0 && this.kind === "color") return { h: 30, s: 10 };
      const k = now.k + (x + y) * (far ? 500 : 100);
      return { k: clamp(k, STRIP_LO, STRIP_HI) };
    }
    if (y < 0 && now.s === 0) return { k: 4000 };
    const step = far ? 10 : 2;
    return {
      h: (now.h + x * step + 360) % 360,
      s: clamp(now.s + y * step, 0, 100),
    };
  }
}
