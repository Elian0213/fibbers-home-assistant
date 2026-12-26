import {
  html,
  nothing,
  type ReactiveController,
  type ReactiveControllerHost,
  type TemplateResult,
} from "lit";

import {
  type LongPress,
  pointerDrag,
  type PointerDragHandlers,
  SliderHold,
  stepFromKey,
} from "@shared/gestures";
import { clamp, pctFromX, snapToStep } from "@shared/util";
import { cx } from "@/foundation/variants";

import { Sender } from "./sender";
import { type } from "./type";

const STILL = 4; // px a finger may move and still tap
const HOLD_MS = 5000; // a slow lamp may take this long to report its new value

/** Where a slider goes from and to. */
export interface Range {
  min: number;
  max: number;
  step: number;
}

const PERCENT: Range = { min: 0, max: 100, step: 1 };

/** What a {@link SlideBar} needs to know from its card. */
export interface SlideBarOptions {
  /** The value as Home Assistant has it. */
  current: () => number;
  commit: (value: number) => Promise<unknown> | void;
  /** Without it a percentage. */
  range?: () => Range;
  /** What an arrow key adds, when that's more than a step. */
  keyStep?: number;
}

/**
 * The value behind a slider: what a finger, a mouse and the keys do to it. Make it once per card.
 *
 * The bar lets the browser scroll up and down (`touch-action: pan-y`), so a page full of sliders
 * still scrolls. Touch only changes the value once it goes sideways, or when it's a tap.
 */
export class SlideBar implements ReactiveController {
  readonly pointer: ReturnType<typeof pointerDrag>;

  private _dragged: number | null = null;

  private _hold: SliderHold;

  private _live = new Sender((value) => this._commit(value));

  constructor(
    private _host: ReactiveControllerHost,
    private _options: SlideBarOptions,
  ) {
    this._hold = new SliderHold(_host, { timeout: HOLD_MS });
    this.pointer = this._gesture();
    _host.addController(this);
  }

  get range(): Range {
    return this._options.range?.() ?? PERCENT;
  }

  /** The value to show: that of the finger, else the one just sent, else the current one. */
  get value(): number {
    this._hold.tolerance = this.range.step / 2;
    return this._dragged ?? this._hold.value(this._options.current());
  }

  /** Wire to `@keydown`. */
  key = (e: KeyboardEvent): void => {
    const { min, max, step } = this.range;
    const next = stepFromKey(e.key, {
      value: this.value,
      min,
      max,
      step: this._options.keyStep ?? step,
    });
    if (next == null) return;
    e.preventDefault();
    this._hold.hold(next);
    this._live.send(next);
    this._host.requestUpdate();
  };

  /** Straight to this value, e.g. by a button next to it. */
  set(value: number): void {
    this._live.drop();
    this._commit(value);
    this._host.requestUpdate();
  }

  /** From here on it's about another lamp: send what was on its way, show what is there. */
  settle(): void {
    this._live.flush();
    this._hold.clear();
  }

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
      const { min, max } = this.range;
      const pct = pctFromX(e.clientX, e.currentTarget as Element);
      return min + (pct / 100) * (max - min);
    };
    const snap = (value: number): number => {
      const { min, max, step } = this.range;
      return snapToStep(value, min, max, step);
    };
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

/** Whether the number starts in the filled part; if not it's beside it. */
export const inside = (pct: number): boolean => pct >= 25;

/** What a {@link slider} needs of a {@link SlideBar}. */
export type SliderBar = Pick<SlideBar, "value" | "range" | "key"> & {
  pointer: Omit<PointerDragHandlers, "abort">;
};

/** What a {@link slider} shows. */
interface SliderOptions {
  bar: SliderBar;
  label: string;
  /** The value in words, e.g. `20.5 °C`; without it a percentage. */
  text?: string;
  /** The color of the filled part and of the number on it. */
  fill?: string;
  ink?: string;
  /** Or a bar with every color on it, and only a line at the value. */
  gradient?: string;
  /** A mark at each of these percentages, e.g. one per lamp. */
  marks?: number[];
  /** What holding it does, e.g. open the lamps. */
  hold?: LongPress;
}

// Dark on every color of a gradient, in both themes.
const DARK = "#14201a";

const mark = (at: number, pct: number): TemplateResult =>
  html`<span
    class=${cx(
      "absolute bottom-1 h-2 w-0.5 -translate-x-1/2 rounded-full",
      at < pct ? "bg-bg" : "bg-ink",
    )}
    style="left:${clamp(at, 1, 99)}%"
  ></span>`;

/**
 * The slider: 48 px high with its value in it. Offline there is none.
 */
export function slider({
  bar,
  label,
  text,
  fill = "var(--color-accent)",
  ink = "var(--color-bg)",
  gradient,
  marks = [],
  hold,
}: SliderOptions): TemplateResult {
  const { value, pointer } = bar;
  const { min, max } = bar.range;
  const pct = clamp(((value - min) / (max - min)) * 100, 0, 100);
  const said = text ?? `${Math.round(pct)}%`;
  const within = !gradient && inside(pct);
  const number = gradient
    ? `${pct < 50 ? "right" : "left"}:16px;color:${DARK}`
    : `left:calc(${pct}% + 12px)`;
  const words = `${type.body} absolute inset-y-0 flex items-center whitespace-nowrap font-bold tabular-nums`;
  return html`<div
    class="relative h-12 min-h-[48px] w-full cursor-pointer touch-pan-y overflow-hidden rounded-[14px] bg-track"
    style=${gradient ? `background:${gradient}` : nothing}
    role="slider"
    tabindex="0"
    aria-label=${label}
    aria-valuemin=${min}
    aria-valuemax=${max}
    aria-valuenow=${Math.round(value * 100) / 100}
    aria-valuetext=${said}
    @pointerdown=${(e: PointerEvent) => {
      pointer.down(e);
      hold?.down(e);
    }}
    @pointermove=${(e: PointerEvent) => {
      pointer.move(e);
      hold?.move(e);
    }}
    @pointerup=${(e: PointerEvent) => {
      pointer.up(e);
      hold?.up();
    }}
    @pointercancel=${(e: PointerEvent) => {
      pointer.cancel(e);
      hold?.up();
    }}
    @lostpointercapture=${pointer.lost}
    @keydown=${bar.key}
  >
    <span
      class="absolute inset-y-0 left-0"
      style=${
        gradient
          ? `left:calc(${pct}% - ${pct / 25}px);width:4px;background:${DARK}`
          : `width:${pct}%;background:${fill}`
      }
    ></span>
    ${marks.map((at) => mark(at, pct))}
    ${
      within
        ? // Twice, so a text wider than the filled part is readable on both sides of its end.
          html`<span class="${words} left-4 text-ink" aria-hidden="true"
              >${said}</span
            ><span
              class="pointer-events-none absolute inset-0"
              style="clip-path:inset(0 ${100 - pct}% 0 0)"
              ><span class="${words} left-4" style="color:${ink}"
                >${said}</span
              ></span
            >`
        : html`<span class=${cx(words, !gradient && "text-ink")} style=${number}
            >${said}</span
          >`
    }
  </div>`;
}
