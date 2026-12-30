import {
  html,
  type ReactiveController,
  type ReactiveControllerHost,
  type TemplateResult,
} from "lit";

const WAIT_MS = 500;
const EACH_MS = 300;
const MOST = 40; // about twelve seconds: a finger that lies on the screen

/** Goes on while a button is held. A tap stays a tap. */
export class Repeat implements ReactiveController {
  private _timer?: ReturnType<typeof setTimeout>;

  private _done = 0;

  constructor(host: ReactiveControllerHost) {
    host.addController(this);
  }

  hostConnected(): void {
    document.addEventListener("visibilitychange", this.stop);
  }

  hostDisconnected(): void {
    document.removeEventListener("visibilitychange", this.stop);
    this.stop();
  }

  start(run: () => void, wait = WAIT_MS): void {
    this.stop();
    this._done = 0;
    const next = (): void => {
      run();
      this._done += 1;
      if (this._done < MOST) this._timer = setTimeout(next, EACH_MS);
    };
    this._timer = setTimeout(next, wait);
  }

  stop = (): void => {
    clearTimeout(this._timer);
  };

  /** Around a button. It gets what a tap does: the click after a hold isn't one more. */
  held = (
    run: () => void,
    button: (tap: (e?: Event) => void) => TemplateResult,
  ): TemplateResult => {
    const tap = (e?: Event): void => {
      // A click of the keyboard has no pointer, so no hold before it either.
      const pointed = (e as MouseEvent | undefined)?.detail !== 0;
      if (!pointed || !this._done) run();
    };
    return html`<span
      class="contents"
      @pointerdown=${() => this.start(run)}
      @pointerup=${this.stop}
      @pointercancel=${this.stop}
      @pointerleave=${this.stop}
      >${button(tap)}</span
    >`;
  };
}
