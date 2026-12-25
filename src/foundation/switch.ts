import {
  html,
  nothing,
  type ReactiveController,
  type ReactiveControllerHost,
  type TemplateResult,
} from "lit";

import { showToast } from "@core/toast";
import { t } from "@shared/i18n";
import { cx } from "@shared/variants";
import type { HomeAssistant } from "@/types/home-assistant";

const ANSWER_MS = 5000;

/** What a {@link Toggle} needs to know from its card. */
export interface ToggleOptions {
  /** What it switches, for a screen reader. */
  name: () => string;
  /** On or off as Home Assistant has it. */
  current: () => boolean;
  set: (on: boolean) => Promise<unknown> | void;
  /** It went back by itself: say so, e.g. with {@link noAnswer}. */
  failed: () => void;
}

/**
 * The state behind a switch. It moves at once and is busy until Home Assistant has the new state.
 * Without that within five seconds, or when it's refused, it goes back to the real one.
 */
export class Toggle implements ReactiveController {
  private _asked: boolean | null = null;

  private _timer?: ReturnType<typeof setTimeout>;

  private _turn = 0; // so a late refusal doesn't undo the next press

  constructor(
    private _host: ReactiveControllerHost,
    private _options: ToggleOptions,
  ) {
    _host.addController(this);
  }

  /** For a screen reader. */
  get name(): string {
    return this._options.name();
  }

  /** What to show: what was asked, else the state Home Assistant has. */
  get on(): boolean {
    return this._asked ?? this._options.current();
  }

  /** Whether it waits for an answer. */
  get busy(): boolean {
    return this._asked !== null;
  }

  press = (): void => {
    if (this.busy) return;
    const asked = !this._options.current();
    this._asked = asked;
    this._turn += 1;
    const turn = this._turn;
    const fail = (): void => {
      if (turn !== this._turn || !this.busy) return;
      this._settle();
      this._options.failed();
      this._host.requestUpdate();
    };
    this._timer = setTimeout(fail, ANSWER_MS);
    (async () => this._options.set(asked))().catch(fail);
    this._host.requestUpdate();
  };

  /** The answer is in when the state is the one asked for. */
  hostUpdate(): void {
    if (this._options.current() === this._asked) this._settle();
  }

  /** The card is gone: nothing to say any more. */
  hostDisconnected(): void {
    this._settle();
  }

  private _settle(): void {
    clearTimeout(this._timer);
    this._asked = null;
  }
}

/** Say that this one didn't answer, at the bottom of the screen. */
export function noAnswer(hass: HomeAssistant | undefined, name: string): void {
  showToast({ hass, message: t(hass, "switch.no_answer", { name }) });
}

/**
 * The switch: 52 × 32 px in a tap area of 56 × 48. Off has a border and the knob on the left, so
 * it doesn't depend on its color. Offline there is none.
 */
export function onOff({ on, busy, name, press }: Toggle): TemplateResult {
  return html`<button
    type="button"
    role="switch"
    class="flex h-[48px] w-[56px] flex-none cursor-pointer items-center justify-center rounded-[16px]"
    aria-checked=${on ? "true" : "false"}
    aria-label=${name}
    aria-busy=${busy ? "true" : nothing}
    @click=${press}
  >
    <span
      class=${cx(
        "relative h-[32px] w-[52px] rounded-full border-2 transition-colors motion-reduce:transition-none",
        on ? "border-accent bg-accent" : "border-muted bg-card2",
      )}
    >
      <span
        class=${cx(
          "absolute top-[4px] h-[20px] w-[20px] rounded-full transition-[left] motion-reduce:transition-none",
          on ? "left-[24px] bg-bg" : "left-[4px] bg-ink2",
        )}
      ></span>
    </span>
  </button>`;
}
