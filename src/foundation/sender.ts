const LIVE_MS = 300; // between two values during a drag or a held key

/** Sends the first value at once, then at most one per `LIVE_MS`, and always the last. */
export class Sender {
  /** What went out last since `start`. */
  sent: number | null = null;

  private _next: number | null = null;

  private _timer?: ReturnType<typeof setTimeout>;

  private _at = -Infinity;

  constructor(private _out: (value: number) => void) {}

  /** A new drag. */
  start(): void {
    this.flush();
    this.sent = null;
  }

  /** This value, now or in a moment. */
  send(value: number): void {
    this._next = value;
    clearTimeout(this._timer);
    const wait = this._at + LIVE_MS - performance.now();
    if (wait <= 0) this.flush();
    else this._timer = setTimeout(() => this.flush(), wait);
  }

  /** Don't wait any longer. */
  flush(): void {
    clearTimeout(this._timer);
    const value = this._next;
    this._next = null;
    if (value === null) return;
    this.sent = value;
    this._at = performance.now();
    this._out(value);
  }

  /** Forget what still had to go. */
  drop(): void {
    clearTimeout(this._timer);
    this._next = null;
  }
}
