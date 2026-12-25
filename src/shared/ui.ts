/* What fingers and keys do, for every control: drag, hold, step and scroll. How the
 * controls look is in src/foundation. */
import type { ReactiveController, ReactiveControllerHost } from "lit";

import { capturePointer } from "@shared/util";

/**
 * Enter/Space → activate, for elements carrying role="button" instead of a real
 * <button> (native buttons get this free). Pair with tabindex="0".
 * @param fn — invoked with the keyboard event
 * @returns keydown handler
 */
export function activateOnKey(
  fn: (e: KeyboardEvent) => void,
): (e: KeyboardEvent) => void {
  return (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fn(e);
    }
  };
}

export interface SliderHoldOptions {
  tolerance?: number;
  timeout?: number;
}

/** Options for {@link SliderHold.value} — the current drag/display state. */
export interface SliderHoldValueOptions {
  dragging?: boolean;
  dragValue?: number;
  gone?: boolean;
}

/**
 * Fixes the "slider snaps back for one round trip" bug once, for every slider.
 * After a commit we HOLD the committed value on screen until the entity catches
 * up (within `tolerance`) or `timeout` elapses — so releasing at 70% on a lamp
 * still reporting 5% doesn't flash 70 → 5 → 70. A Lit ReactiveController so the
 * timeout can re-render, and it cleans up on disconnect.
 *
 *   this._hold = new SliderHold(this, { tolerance: 2 });     // in setConfig
 *   this._hold.hold(pct);                                    // in commit, before callService
 *   this._hold.value(hassPct, { dragging, dragValue, gone }) // when computing the display
 */
export class SliderHold implements ReactiveController {
  private host: ReactiveControllerHost;

  /** Landing tolerance — cards retune it per entity (e.g. step/2 for numbers). */
  tolerance: number;

  private timeout: number;

  private _pending: number | null;

  private _timer: ReturnType<typeof setTimeout> | null;

  /**
   * Attach the hold to `host` as a reactive controller.
   * @param host — the Lit host to attach the controller to.
   * @param opts — `{ tolerance, timeout }`.
   */
  constructor(
    host: ReactiveControllerHost,
    { tolerance = 2, timeout = 2000 }: SliderHoldOptions = {},
  ) {
    this.host = host;
    host.addController(this);
    this.tolerance = tolerance;
    this.timeout = timeout;
    this._pending = null;
    this._timer = null;
  }

  /** Hold `value` on screen and start the release timer. */
  hold(value: number): void {
    this._pending = value;
    if (this._timer != null) clearTimeout(this._timer);
    this._timer = setTimeout(() => {
      this._pending = null;
      this._timer = null;
      this.host.requestUpdate();
    }, this.timeout);
  }

  /**
   * The value to display: drag value while dragging → held value until the entity
   * lands (or vanishes) → the entity value. Never compares for equality —
   * `tolerance` absorbs brightness_pct↔0-255 rounding and seek drift.
   * @param opts — `{ dragging, dragValue, gone }`
   * @returns the value to render
   */
  value(
    entityValue: number,
    { dragging, dragValue, gone }: SliderHoldValueOptions = {},
  ): number {
    if (dragging) return dragValue as number;
    if (this._pending == null) return entityValue;
    const landed =
      entityValue != null &&
      Math.abs(entityValue - this._pending) <= this.tolerance;
    if (gone || landed) {
      // already rendering the entity value — clear silently, no requestUpdate
      this._pending = null;
      if (this._timer != null) clearTimeout(this._timer);
      this._timer = null;
      return entityValue;
    }
    return this._pending;
  }

  /**
   * Drop a pending hold without waiting for the entity to land — call from a failed
   * commit (`.catch`) so a service error doesn't freeze the display on the
   * optimistic value until the timeout.
   */
  clear(): void {
    if (this._pending == null && this._timer == null) return;
    this._pending = null;
    if (this._timer != null) clearTimeout(this._timer);
    this._timer = null;
    this.host.requestUpdate();
  }

  hostDisconnected(): void {
    this._pending = null;
    if (this._timer != null) clearTimeout(this._timer);
    this._timer = null;
    // Lit does have removeController — deregister so the host doesn't retain the
    // controller after unmount. (Cards still reuse one hold across setConfig; that
    // guard prevents stacking a fresh controller per editor keystroke, which
    // hostDisconnected can't help with since it only fires on unmount.)
    if (this.host.removeController) this.host.removeController(this);
  }
}

/** Live gesture bookkeeping handed to {@link pointerDrag} callbacks. */
interface PointerDragState {
  pointerId: number;
  startX: number;
  startY: number;
  /** True once the pointer has travelled past the slop distance. */
  moved: boolean;
}

/** Options (callbacks) for {@link pointerDrag}. */
export interface PointerDragOptions {
  /** Movement (px, euclidean) before `moved` flips — a stationary tap stays under it. Default 4. */
  slop?: number;
  /**
   * The element to capture the pointer on. MUST be an element whose identity
   * survives Lit re-renders mid-drag (a stable container, not a marker that gets
   * re-created) — losing the captured element kills the gesture. Default:
   * `e.currentTarget`.
   */
  captureEl?: (e: PointerEvent) => Element | null;
  /** Gesture gate — return false to reject this pointerdown (e.g. unavailable entity). */
  start?: (e: PointerEvent, s: PointerDragState) => boolean | void;
  move?: (e: PointerEvent, s: PointerDragState) => void;
  /** `e` is null for a cancelled gesture (pointercancel / capture loss / abort). */
  end: (e: PointerEvent | null, s: PointerDragState) => void;
}

/** The pointer handlers returned by {@link pointerDrag}. */
export interface PointerDragHandlers {
  down(e: PointerEvent): void;
  move(e: PointerEvent): void;
  up(e: PointerEvent): void;
  /** Wire to `@pointercancel`. Also callable without an event (host-side). */
  cancel(e?: PointerEvent): void;
  /** Wire to `@lostpointercapture` — a no-op after a normal release. */
  lost(e: PointerEvent): void;
  /** Host-side reset (e.g. the remote switching devices mid-drag). */
  abort(): void;
}

/**
 * Make a horizontal-overflow element drag-scrollable with a mouse (touch/pen keep
 * their native momentum pan). Idempotent — safe to call from a Lit `ref` on every
 * render. A drag past a few px swallows the click that follows, so dragging the
 * strip to scroll doesn't also activate whatever tile ends up under the pointer.
 * @param el — the horizontally scrollable container
 */
export function dragScroll(el: HTMLElement): void {
  const node = el; // alias so mutations aren't flagged as param reassignment
  if (node.dataset.dragscroll) return; // wire once
  node.dataset.dragscroll = "1";
  let down = false;
  let startX = 0;
  let startLeft = 0;
  let moved = false;
  node.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse") return;
    down = true;
    moved = false;
    startX = e.clientX;
    startLeft = node.scrollLeft;
    node.style.cursor = "grabbing";
  });
  node.addEventListener("pointermove", (e) => {
    if (!down) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 3) moved = true;
    node.scrollLeft = startLeft - dx;
  });
  const end = (): void => {
    down = false;
    node.style.cursor = "";
  };
  node.addEventListener("pointerup", end);
  node.addEventListener("pointercancel", end);
  node.addEventListener("pointerleave", end);
  node.addEventListener(
    "click",
    (e) => {
      if (!moved) return;
      e.stopPropagation();
      e.preventDefault();
      moved = false;
    },
    true, // capture: run before the tile's own click handler
  );
}

/**
 * The low-level single-pointer drag gesture every continuous interaction builds
 * on (value sliders, colour wheel): capture on down, track ONE pointer by its
 * pointerId — a second finger / palm touch is ignored instead of hijacking the
 * gesture — and end exactly once.
 *
 * Touch requirements, learned the hard way:
 * - The surface MUST carry `touch-action: none` (`touch-none`). Anything looser
 *   (`pan-y`) lets the browser claim a slightly-vertical drag for scrolling and
 *   fire `pointercancel` mid-gesture — the drag dies under the finger.
 * - `@lostpointercapture` always fires after a normal release too. The active
 *   flag is cleared BEFORE `end()` runs, so the trailing `lost` is a no-op; only
 *   a mid-drag capture loss (matching pointerId, still active) cancels.
 * @param opts — `{ slop?, captureEl?, start?, move?, end }`
 * @returns `{ down, move, up, cancel, lost, abort }` pointer handlers
 */
export function pointerDrag({
  slop = 4,
  captureEl,
  start,
  move,
  end,
}: PointerDragOptions): PointerDragHandlers {
  let s: PointerDragState | null = null;
  const finish = (e: PointerEvent | null): void => {
    if (!s) return;
    const done = s;
    s = null; // clear first — the trailing lostpointercapture must see no gesture
    end(e, done);
  };
  return {
    down(e) {
      if (s) return; // one pointer owns the gesture; ignore extra fingers
      const st: PointerDragState = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
      };
      if (start && start(e, st) === false) return;
      s = st;
      capturePointer(
        (captureEl ? captureEl(e) : null) || (e.currentTarget as Element),
        e.pointerId,
      );
    },
    move(e) {
      if (!s || e.pointerId !== s.pointerId) return;
      if (!s.moved) {
        const dx = e.clientX - s.startX;
        const dy = e.clientY - s.startY;
        s.moved = dx * dx + dy * dy >= slop * slop;
      }
      if (move) move(e, s);
    },
    up(e) {
      if (!s || e.pointerId !== s.pointerId) return;
      finish(e);
    },
    cancel(e) {
      if (!s || (e && e.pointerId !== s.pointerId)) return;
      finish(null);
    },
    lost(e) {
      // After a normal release `s` is already null; only a genuine mid-drag
      // capture loss (our pointer, gesture still active) cancels.
      if (!s || e.pointerId !== s.pointerId) return;
      finish(null);
    },
    abort() {
      finish(null);
    },
  };
}

/** The pointer handlers returned by {@link sliderDrag}. */
export interface SliderDragHandlers {
  down(e: PointerEvent): void;
  move(e: PointerEvent): void;
  up(e: PointerEvent): void;
  cancel(e?: PointerEvent): void;
  /** Wire to `@lostpointercapture` — cancels only a genuine mid-drag capture loss. */
  lost(e: PointerEvent): void;
  abort(): void;
}

/** Options (callbacks) for {@link sliderDrag}. */
export interface SliderDragOptions {
  /** Pointer event → the absolute value at that track position. */
  read: (e: PointerEvent) => number;
  /**
   * The value the gesture starts from (usually the currently displayed value).
   * When given, dragging is RELATIVE: the value follows the finger's delta from
   * wherever it landed, instead of teleporting to the touch position. A
   * stationary tap still sets the tapped position (tap-to-set).
   */
  base?: () => number;
  /** Clamp/snap `base + delta` into the value space. Default: clamp to [0,100]. */
  clampValue?: (v: number) => number;
  frame: (value: number | null, dragging: boolean) => void;
  live: (value: number) => void;
  end: (value: number | null) => void;
  guard?: () => boolean;
}

/**
 * The shared pointer-drag gesture for the value sliders (brightness / number /
 * remote volume), built on {@link pointerDrag}: capture on down, live-track
 * through the caller's debounce once the pointer clears the slop
 * (leading-suppressed — a stationary tap commits exactly once, on release),
 * final value wins on release. With `base` the drag is relative — grab anywhere
 * on the track and the value adjusts from where it was, no jump.
 *
 *   this._drag = sliderDrag({
 *     guard: () => this._unavail(),                             // optional
 *     read: (e) => Math.round(pctFromX(e.clientX, e.currentTarget)),
 *     base: () => this._displayPct(),                           // relative drag
 *     frame: (v, dragging) => { this._dragging = dragging; if (v != null) this._dragPct = v; },
 *     live: (v) => this._debouncedCommit(v),                    // streamed mid-drag
 *     end: (v) => { this._debouncedCommit.cancel(); if (v != null) this._commit(v); },
 *   });
 *   // wire: onDown: drag.down, onMove: drag.move, onUp: drag.up,
 *   //       onCancel: drag.cancel, onLost: drag.lost
 *
 * The slider surface must carry `touch-none` (see {@link pointerDrag}).
 * `end(null)` signals a cancelled gesture: drop the pending debounced write,
 * commit nothing. `abort()` is for host-side resets.
 * @param opts — `{ read, base?, clampValue?, frame, live, end, guard? }`
 * @returns `{ down, move, up, cancel, lost, abort }` pointer handlers
 */
export function sliderDrag({
  read,
  base,
  clampValue,
  frame,
  live,
  end,
  guard,
}: SliderDragOptions): SliderDragHandlers {
  const clampV =
    clampValue || ((v: number): number => Math.max(0, Math.min(100, v)));
  let v0 = 0; // value at gesture start (base, else the tapped position)
  let read0 = 0; // track value under the pointer at gesture start
  const valueAt = (e: PointerEvent, s: PointerDragState): number =>
    // Relative while dragging; a stationary tap (no slop cleared) sets the
    // tapped position on release instead.
    s.moved && base ? clampV(v0 + (read(e) - read0)) : clampV(read(e));
  return pointerDrag({
    start: (e) => {
      if (guard && guard()) return false;
      read0 = read(e);
      v0 = base ? base() : read0;
      frame(v0, true); // relative mode: the knob holds its value — no jump
      return true;
    },
    move: (e, s) => {
      if (!s.moved) return; // sub-slop jitter: neither the knob nor a commit moves
      const v = valueAt(e, s);
      frame(v, true);
      live(v);
    },
    end: (e, s) => {
      if (!e) {
        frame(null, false);
        end(null);
        return;
      }
      const v = valueAt(e, s);
      frame(v, false);
      end(v);
    },
  });
}

/** The value-space passed to {@link stepFromKey}. */
export interface StepRange {
  value: number;
  min: number;
  max: number;
  step: number;
}

/**
 * Arrow/Home/End/PageUp-Down → a new value, clamped to [min,max]. Shared by every
 * slider so keyboard behaviour is identical. PageUp/Down jump by a tenth of the
 * range (or one step, whichever is larger). Returns null for keys we don't handle,
 * so the caller can ignore them.
 * @param key — KeyboardEvent.key
 * @param range — `{ value, min, max, step }`
 * @returns clamped next value, or null
 */
export function stepFromKey(
  key: string,
  { value, min, max, step }: StepRange,
): number | null {
  const big = Math.max(step, (max - min) / 10);
  let next: number;
  switch (key) {
    case "ArrowRight":
    case "ArrowUp":
      next = value + step;
      break;
    case "ArrowLeft":
    case "ArrowDown":
      next = value - step;
      break;
    case "PageUp":
      next = value + big;
      break;
    case "PageDown":
      next = value - big;
      break;
    case "Home":
      next = min;
      break;
    case "End":
      next = max;
      break;
    default:
      return null;
  }
  return Math.min(max, Math.max(min, next));
}

/** Pointer hooks returned by {@link longPress}; `fired` is true once the hold ran. */
export interface LongPress {
  down(e: PointerEvent): void;
  move(e: PointerEvent): void;
  up(): void;
  readonly fired: boolean;
}

/**
 * A press held still for `ms` runs `onHold`. Moving past `slop` px or lifting
 * first cancels it. Check `fired` in the click handler to swallow the click that
 * follows a long-press. Call `up()` from disconnectedCallback too.
 */
export function longPress(onHold: () => void, ms = 500, slop = 8): LongPress {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let x = 0;
  let y = 0;
  let fired = false;
  const stop = (): void => {
    clearTimeout(timer);
    timer = undefined;
  };
  return {
    down(e) {
      stop();
      fired = false;
      x = e.clientX;
      y = e.clientY;
      timer = setTimeout(() => {
        timer = undefined;
        fired = true;
        onHold();
      }, ms);
    },
    move(e) {
      if (timer && Math.hypot(e.clientX - x, e.clientY - y) > slop) stop();
    },
    up: stop,
    get fired() {
      return fired;
    },
  };
}
