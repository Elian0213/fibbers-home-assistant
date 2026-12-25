import {
  html,
  nothing,
  type ReactiveController,
  type ReactiveControllerHost,
  type TemplateResult,
} from "lit";

import { pointerDrag, SliderHold, stepFromKey } from "@shared/ui";
import { clamp, pctFromX, snapToStep } from "@shared/util";
import { cx } from "@shared/variants";

import { Sender } from "./sender";
import { type } from "./type";

const STILL = 4; // px a finger may move and still tap
const HOLD_MS = 5000; // a slow lamp may take this long to report its new value

/** What a {@link SlideBar} needs to know from its card. */
export interface SlideBarOptions {
  /** The value as Home Assistant has it. */
  current: () => number;
  commit: (value: number) => Promise<unknown> | void;
  min?: number;
  max?: number;
  step?: number;
}

/**
 * The value behind a slider: what a finger, a mouse and the keys do to it. Make it once per card.
 *
 * The bar lets the browser scroll up and down (`touch-action: pan-y`), so a page full of sliders
 * still scrolls. Touch only changes the value once it goes sideways, or when it's a tap.
 */
export class SlideBar implements ReactiveController {
  readonly min: number;

  readonly max: number;

  readonly step: number;

  readonly pointer: ReturnType<typeof pointerDrag>;

  private _dragged: number | null = null;

  private _hold: SliderHold;

  private _live = new Sender((value) => this._commit(value));

  constructor(
    private _host: ReactiveControllerHost,
    private _options: SlideBarOptions,
  ) {
    const { min = 0, max = 100, step = 1 } = _options;
    this.min = min;
    this.max = max;
    this.step = step;
    this._hold = new SliderHold(_host, {
      tolerance: step / 2,
      timeout: HOLD_MS,
    });
    this.pointer = this._gesture();
    _host.addController(this);
  }

  /** The value to show: that of the finger, else the one just sent, else the current one. */
  get value(): number {
    return this._dragged ?? this._hold.value(this._options.current());
  }

  /** Wire to `@keydown`. */
  key = (e: KeyboardEvent): void => {
    const { min, max, step, value } = this;
    const next = stepFromKey(e.key, { value, min, max, step });
    if (next == null) return;
    e.preventDefault();
    this._hold.hold(next);
    this._live.send(next);
    this._host.requestUpdate();
  };

  /** The card or the window is gone: what still had to be sent goes now. */
  hostDisconnected(): void {
    this._live.flush();
  }

  private _commit(value: number): void {
    this._hold.hold(value);
    this._options.commit(value)?.catch(() => {
      if (this._live.sent === value) this._hold.clear();
    });
  }

  private _show(value: number | null): void {
    this._dragged = value;
    this._host.requestUpdate();
  }

  private _gesture(): ReturnType<typeof pointerDrag> {
    const read = (e: PointerEvent): number => {
      const pct = pctFromX(e.clientX, e.currentTarget as Element);
      return this.min + (pct / 100) * (this.max - this.min);
    };
    const snap = (value: number): number =>
      snapToStep(value, this.min, this.max, this.step);
    let from = 0;
    let under = 0; // the value under the finger where it landed
    let sideways: boolean | null = null; // null: not known yet
    const dragged = (e: PointerEvent): number => snap(from + read(e) - under);
    return pointerDrag({
      start: (e) => {
        from = this.value;
        under = read(e);
        sideways = null;
        this._live.start();
      },
      move: (e, { moved, startX, startY }) => {
        if (!moved) return;
        sideways ??=
          e.pointerType === "mouse" ||
          Math.abs(e.clientX - startX) > Math.abs(e.clientY - startY);
        if (!sideways) return;
        const value = dragged(e);
        if (value === this.value) return;
        this._show(value);
        this._live.send(value);
      },
      end: (e, { moved, startX, startY }) => {
        this._live.drop();
        const still =
          !moved &&
          e !== null &&
          Math.hypot(e.clientX - startX, e.clientY - startY) < STILL;
        if (e && (sideways || still)) {
          const value = sideways ? dragged(e) : snap(read(e));
          this._hold.hold(value);
          if (value !== this._live.sent) {
            this._live.send(value);
            this._live.flush();
          }
        } else if (this._live.sent !== null) {
          this._commit(from); // broken off: the lamp goes back too
        }
        this._show(null);
      },
    });
  }
}

/** Whether the number fits in the filled part; if not it's beside it. */
export const inside = (pct: number): boolean => pct >= 25;

/** What a {@link slider} shows. */
export interface SliderOptions {
  bar: SlideBar;
  label: string;
  /** The value in words, e.g. `20.5 °C`; without it a percentage. */
  text?: string;
}

/** The slider: 48 px high with its value in it. Offline there is none, off neither. */
export function slider({ bar, label, text }: SliderOptions): TemplateResult {
  const { value, min, max, pointer } = bar;
  const pct = clamp(((value - min) / (max - min)) * 100, 0, 100);
  const said = text ?? `${Math.round(pct)}%`;
  return html`<div
    class="relative h-12 min-h-[48px] w-full cursor-pointer touch-pan-y overflow-hidden rounded-[14px] bg-track"
    role="slider"
    tabindex="0"
    aria-label=${label}
    aria-valuemin=${min}
    aria-valuemax=${max}
    aria-valuenow=${Math.round(value * 100) / 100}
    aria-valuetext=${said}
    @pointerdown=${pointer.down}
    @pointermove=${pointer.move}
    @pointerup=${pointer.up}
    @pointercancel=${pointer.cancel}
    @lostpointercapture=${pointer.lost}
    @keydown=${bar.key}
  >
    <span
      class="absolute inset-y-0 left-0 bg-accent"
      style="width:${pct}%"
    ></span>
    <span
      class=${cx(
        "absolute inset-y-0 flex items-center whitespace-nowrap font-bold tabular-nums",
        type.body,
        inside(pct) ? "left-4 text-bg" : "text-ink",
      )}
      style=${inside(pct) ? nothing : `left:calc(${pct}% + 12px)`}
      >${said}</span
    >
  </div>`;
}
