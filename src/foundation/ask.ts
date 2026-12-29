import {
  html,
  type ReactiveController,
  type ReactiveControllerHost,
  type TemplateResult,
} from "lit";

import { line, type RowOptions, surface } from "./row";

const AGAIN_MS = 4000;

/**
 * Asks first: a tap says what will happen, a second one within four seconds does it. One per card;
 * `id` tells its buttons apart.
 */
export class AskFirst implements ReactiveController {
  private _asked?: string;

  private _timer?: ReturnType<typeof setTimeout>;

  constructor(private _host: ReactiveControllerHost) {
    _host.addController(this);
  }

  /** Whether this one waits for its second tap. */
  asks = (id: string): boolean => this._asked === id;

  tap(id: string, run: () => void): void {
    const again = this.asks(id);
    clearTimeout(this._timer);
    this._asked = again ? undefined : id;
    if (again) run();
    else
      this._timer = setTimeout(() => {
        this._asked = undefined;
        this._host.requestUpdate();
      }, AGAIN_MS);
    this._host.requestUpdate();
  }

  hostDisconnected(): void {
    clearTimeout(this._timer);
    this._asked = undefined;
  }
}

/**
 * A row that asks first. While it asks it says `question` instead of its name, also to a screen
 * reader.
 */
export const askRow = (
  ask: AskFirst,
  id: string,
  {
    question,
    run,
    ...row
  }: Omit<RowOptions, "onIcon" | "onOpen"> & {
    question: string;
    run: () => void;
  },
): TemplateResult => {
  const asks = ask.asks(id);
  return surface(
    line({
      ...row,
      name: html`<span role="status">${asks ? question : row.name}</span>`,
      tone: asks ? "text-orange" : row.tone,
      arrow: false,
      onOpen: () => ask.tap(id, run),
    }),
    { look: asks ? "asks" : undefined },
  );
};
