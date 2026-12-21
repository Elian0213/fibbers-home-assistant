/* ================================================================== *
 * month — the month the Past cards show, per `group` (a YAML option), so
 * cards with the same group stay in step without knowing about each other:
 * the month strip selects, the summary and the lists follow.
 * ================================================================== */
import type { ReactiveController, ReactiveControllerHost } from "lit";

// Every card of the page listens to the same bus.
const bus = new EventTarget();

const MONTHS = new Map<string, string>();

/** Fired when a group's month changes; `detail` is the group. */
const MONTH_CHANGED = "month";

/** The month (a column key) selected in `group`, if any. */
export const selectedMonth = (group: string): string | undefined =>
  MONTHS.get(group);

/** Select `key` in `group`; every card of that group re-renders. */
export function selectMonth(group: string, key: string): void {
  if (MONTHS.get(group) === key) return;
  MONTHS.set(group, key);
  bus.dispatchEvent(new CustomEvent(MONTH_CHANGED, { detail: group }));
}

/** Re-renders its host when the month of the host's group changes. */
export class MonthSelection implements ReactiveController {
  constructor(
    private host: ReactiveControllerHost,
    private group: () => string,
  ) {
    host.addController(this);
  }

  /** The selected month, if any card of the group picked one. */
  get value(): string | undefined {
    return selectedMonth(this.group());
  }

  /** Select a month for the whole group. */
  select(key: string): void {
    selectMonth(this.group(), key);
  }

  private _onChange = (e: Event): void => {
    if ((e as CustomEvent<string>).detail === this.group())
      this.host.requestUpdate();
  };

  /** Listen while the card is on the page. */
  hostConnected(): void {
    bus.addEventListener(MONTH_CHANGED, this._onChange);
  }

  /** Stop listening when the card leaves. */
  hostDisconnected(): void {
    bus.removeEventListener(MONTH_CHANGED, this._onChange);
  }
}
