/* ================================================================== *
 * preview — asks the bridge what spending or saving an amount would do,
 * for the windows with an amount field. It waits until the typing stops
 * and keeps the last answer until the next one is in.
 * ================================================================== */
import type { ReactiveController, ReactiveControllerHost } from "lit";

import type { HomeAssistant } from "@/types/home-assistant";

import { bankCall, type PreviewRequest, type PreviewResult } from "../bank-api";

export const TYPING_MS = 300;

type Host = ReactiveControllerHost & { hass?: HomeAssistant };

/** The bridge's answer to the last amount asked. */
export class Preview implements ReactiveController {
  value?: PreviewResult;

  error?: Error;

  private _timer?: ReturnType<typeof setTimeout>;

  // Only the newest question may set the answer.
  private _asked = 0;

  constructor(private host: Host) {
    host.addController(this);
  }

  /** Ask after a pause in the typing; `wait` 0 asks at once. */
  ask(request: PreviewRequest, wait = TYPING_MS): void {
    this.cancel();
    this._timer = setTimeout(() => this._send(request), wait);
  }

  /** Forget the question that is waiting or running. */
  cancel(): void {
    clearTimeout(this._timer);
    this._asked += 1;
  }

  /** Forget the answer too: the amount was cleared. */
  clear(): void {
    this.cancel();
    this.value = undefined;
    this.error = undefined;
    this.host.requestUpdate();
  }

  /** Nothing may arrive once the window is closed. */
  hostDisconnected(): void {
    this.cancel();
  }

  private async _send(request: PreviewRequest): Promise<void> {
    const { hass } = this.host;
    if (!hass) return;
    this._asked += 1;
    const asked = this._asked;
    try {
      const value = await bankCall(hass, "bank_preview", request);
      if (asked !== this._asked) return;
      this.value = value;
      this.error = undefined;
    } catch (e) {
      if (asked !== this._asked) return;
      this.error = e as Error;
    }
    this.host.requestUpdate();
  }
}
