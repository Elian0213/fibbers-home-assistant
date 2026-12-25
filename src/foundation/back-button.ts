const ENTRY = "fibWindow";
const onEntry = (): boolean => window.history.state?.[ENTRY] === true;

/** A step in the history while the window is open, so the back button closes it and not the page. */
export class BackButton {
  private _leaving = false; // our own step back is still under way

  private _on = false;

  constructor(private _pressed: () => void) {}

  /** The window opened. */
  open(): void {
    this._on = true;
    window.addEventListener("popstate", this._popped);
    if (!this._leaving) this._push();
  }

  /** Closed another way: take the step out again, unless the page has moved on. */
  close(): void {
    this._on = false;
    if (this._leaving || !onEntry()) return;
    this._leaving = true;
    window.history.back();
  }

  private _push(): void {
    if (!onEntry()) window.history.pushState({ [ENTRY]: true }, "");
  }

  private _popped = (): void => {
    const own = this._leaving;
    this._leaving = false;
    if (this._on) {
      if (own)
        this._push(); // opened again in the meantime
      else if (!onEntry()) this._pressed();
    }
    if (!this._on) window.removeEventListener("popstate", this._popped);
  };
}
