/* The volume scrub strip, pre-bound so the view wires stable listeners. */
import { capturePointer } from "@shared/util";

import type { RemoteHost } from "./host";

type ScrubHost = Pick<
  RemoteHost,
  "send" | "cmd" | "unavail" | "volDo" | "volDelegated"
> & { requestUpdate(): void };

/**
 * Volume scrub strip (a device with no `volume_level`): one step per ~STEP_PX of
 * horizontal drag past the slop, throttled 120ms; the throttle is shared with the
 * end-button keyboard path. `step` recomputes the route each call — both directions
 * gate on the presence of the `volume_up` command (remote), else media_player step.
 */
export class VolumeScrub {
  private host: ScrubHost;

  private drag: { lastX: number; moved: boolean } | null = null;

  private lock = false;

  private lockT?: ReturnType<typeof setTimeout>;

  constructor(host: ScrubHost) {
    this.host = host;
  }

  readonly step = (dir: number): void => {
    if (this.host.unavail()) return;
    const key = dir > 0 ? "volume_up" : "volume_down";
    // A delegated volume never routes through the device's own remote — the Apple
    // TV accepts pyatv volume_up and changes nothing, because the sound leaves the TV.
    if (!this.host.volDelegated() && this.host.cmd("volume_up"))
      this.host.send(key);
    else this.host.volDo(key);
  };

  readonly stepThrottled = (dir: number): void => {
    if (this.lock) return;
    this.step(dir);
    this.lock = true;
    clearTimeout(this.lockT);
    this.lockT = setTimeout(() => {
      this.lock = false;
    }, 120);
  };

  readonly down = (e: PointerEvent): void => {
    if (this.host.unavail()) return;
    capturePointer(e.currentTarget as Element, e.pointerId);
    this.drag = { lastX: e.clientX, moved: false };
    this.host.requestUpdate(); // reflect the .dragging grip state
  };

  readonly move = (e: PointerEvent): void => {
    const s = this.drag;
    if (!s) return;
    const SLOP = 4;
    const STEP_PX = 22;
    if (!s.moved && Math.abs(e.clientX - s.lastX) < SLOP) return;
    s.moved = true;
    if (Math.abs(e.clientX - s.lastX) >= STEP_PX && !this.lock) {
      this.stepThrottled(e.clientX > s.lastX ? 1 : -1);
      s.lastX = e.clientX;
    }
  };

  readonly up = (): void => {
    this.drag = null;
    this.host.requestUpdate(); // clear the .dragging grip state
  };

  readonly active = (): boolean => !!this.drag;

  /** Drop a drag in flight and its throttle. */
  reset(): void {
    this.drag = null;
    this.lock = false;
    clearTimeout(this.lockT);
  }

  /** Only the timer: for when the card leaves the page. */
  stopTimer(): void {
    clearTimeout(this.lockT);
  }
}
