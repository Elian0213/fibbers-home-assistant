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

// How many cards of a group are on the page, for the groups that forget.
const SHOWN = new Map<string, number>();

/** Re-renders its host when the month of the host's group changes. */
export class MonthSelection implements ReactiveController {
  constructor(
    private host: ReactiveControllerHost,
    private group: () => string,
    /** Forget the month once the last card of the group left the page. */
    private forgets = false,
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

  private _joined?: string;

  private _onChange = (e: Event): void => {
    if ((e as CustomEvent<string>).detail === this.group())
      this.host.requestUpdate();
  };

  /** Listen while the card is on the page. */
  hostConnected(): void {
    bus.addEventListener(MONTH_CHANGED, this._onChange);
    if (!this.forgets) return;
    this._joined = this.group();
    SHOWN.set(this._joined, (SHOWN.get(this._joined) ?? 0) + 1);
  }

  /** Stop listening when the card leaves. */
  hostDisconnected(): void {
    bus.removeEventListener(MONTH_CHANGED, this._onChange);
    if (this._joined == null) return;
    const left = (SHOWN.get(this._joined) ?? 1) - 1;
    SHOWN.set(this._joined, left);
    if (!left) MONTHS.delete(this._joined);
    this._joined = undefined;
  }
}
