/* The swipe surface of the d-pad, pre-bound so the view wires stable listeners. */
import { capturePointer } from "@shared/util";

import type { RemoteHost } from "./host";

/** D-pad swipe surface (swipe/both modes): tap → ok, flick → the dominant direction. */
export class DpadSwipe {
  private host: Pick<RemoteHost, "send">;

  private from: { x: number; y: number } | null = null;

  constructor(host: Pick<RemoteHost, "send">) {
    this.host = host;
  }

  readonly start = (e: PointerEvent): void => {
    capturePointer(e.currentTarget as Element, e.pointerId);
    this.from = { x: e.clientX, y: e.clientY };
  };

  readonly end = (e: PointerEvent): void => {
    const s = this.from;
    this.from = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.hypot(dx, dy) < 24) {
      this.host.send("ok"); // tap
      return;
    }
    let dir: string;
    if (Math.abs(dx) > Math.abs(dy)) dir = dx > 0 ? "right" : "left";
    else dir = dy > 0 ? "down" : "up";
    this.host.send(dir);
  };

  readonly cancel = (): void => {
    this.from = null;
  };
}
