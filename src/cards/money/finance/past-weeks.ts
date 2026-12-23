/* ================================================================== *
 * past-weeks — which seven days fibbers-week shows, and the bridge's
 * numbers for them. Only the view asked for last is ever shown. Weeks stay
 * loaded until the day budget sensor changes, and the one before the week
 * shown is loaded in advance.
 * ================================================================== */
import type { ReactiveController, ReactiveControllerHost } from "lit";

import type { HassEntity, HomeAssistant } from "@/types/home-assistant";

import { bankCall, type DaysResult } from "../bank-api";
import { onInvalidated } from "./store";
import { isOldest, weekRange } from "./weeks";

/** After this many ms the old days make room for grey ones. */
export const SLOW_MS = 300;

interface Loaded {
  result?: DaysResult;
  error?: Error;
}

type Host = ReactiveControllerHost & { hass?: HomeAssistant };

/** The day budget sensor and the day it is about. */
type Source = () => { sensor: HassEntity; today: string } | null;

/** The week a card shows, and whether its days are there. */
export type WeekView =
  | { state: "ready"; back: number; result: DaysResult | null }
  /** `old`: what was shown before, while that is not long ago. */
  | {
      state: "loading";
      back: number;
      old: { back: number; result: DaysResult | null } | null;
    }
  | { state: "failed"; back: number };

/** The view of a card, moved by its arrows and swipes. */
export class PastWeeks implements ReactiveController {
  /** Steps of seven days back; 0 is the next seven days. */
  back = 0;

  private _firstDay?: string | null;

  private _weeks = new Map<string, Loaded>();

  private _sensor?: HassEntity;

  private _today = "";

  // What is on the card, for while the next days load.
  private _shown: { back: number; start: string; result: DaysResult | null } = {
    back: 0,
    start: "",
    result: null,
  };

  private _slow = false;

  private _timer?: ReturnType<typeof setTimeout>;

  private _stop?: () => void;

  constructor(
    private host: Host,
    private source: Source,
  ) {
    host.addController(this);
  }

  /** Always the next seven days when the page opens. */
  hostConnected(): void {
    this.back = 0;
    // Another category for a payment changes the days, not the sensor.
    this._stop = onInvalidated(() => {
      this._weeks.clear();
      this.host.requestUpdate();
    });
  }

  /** Nothing is asked or timed once the card is gone. */
  hostDisconnected(): void {
    this._stop?.();
    clearTimeout(this._timer);
  }

  /** Drop what is loaded once the sensor changed, and load what is shown. */
  hostUpdate(): void {
    const now = this.source();
    if (!now) return;
    if (now.sensor !== this._sensor) {
      this._sensor = now.sensor;
      this._weeks.clear();
    }
    this._today = now.today;
    if (!this.back) return;
    this._load(this.back);
    if (this._at(this.back)?.result && !this.oldest) this._load(this.back + 1);
  }

  /** Whether nothing was paid before the days shown. */
  get oldest(): boolean {
    return (
      !!this._today &&
      isOldest(weekRange(this._today, this.back), this._firstDay)
    );
  }

  /** What to draw. */
  get view(): WeekView {
    const { back } = this;
    const { start } = weekRange(this._today, back);
    if (!back) return this._show(0, start, null);
    const week = this._at(back);
    if (week?.result) return this._show(back, start, week.result);
    if (week?.error) return { state: "failed", back };
    // The same days again after a change: what was there is still right.
    if (this._shown.start === start && this._shown.back)
      return { state: "ready", back, result: this._shown.result };
    return { state: "loading", back, old: this._slow ? null : this._shown };
  }

  /** Show the days `back` steps back. */
  go(back: number): void {
    if (back < 0 || (back > this.back && this.oldest)) return;
    this.back = back;
    // One that failed, maybe while nobody looked, gets another try.
    if (this._at(back)?.error) this._weeks.delete(this._start(back));
    this._slow = false;
    clearTimeout(this._timer);
    this._timer = setTimeout(() => {
      this._slow = true;
      this.host.requestUpdate();
    }, SLOW_MS);
    this.host.requestUpdate();
  }

  /** Ask for the days shown again. */
  retry(): void {
    this.go(this.back);
  }

  private _show(
    back: number,
    start: string,
    result: DaysResult | null,
  ): WeekView {
    clearTimeout(this._timer);
    this._shown = { back, start, result };
    return { state: "ready", back, result };
  }

  private _start(back: number): string {
    return weekRange(this._today, back).start;
  }

  private _at(back: number): Loaded | undefined {
    return this._weeks.get(this._start(back));
  }

  private _load(back: number): void {
    const { hass } = this.host;
    const range = weekRange(this._today, back);
    if (!hass || this._weeks.has(range.start)) return;
    const week: Loaded = {};
    this._weeks.set(range.start, week);
    bankCall(hass, "days", { start: range.start, end: range.end })
      .then((result) => {
        week.result = result;
        this._firstDay = result.first_day;
      })
      .catch((e: unknown) => {
        week.error = e as Error;
      })
      .finally(() => {
        // One loaded in advance or passed by is no news to the card.
        if (this._weeks.get(range.start) === week) this.host.requestUpdate();
      });
  }
}
