import {
  html,
  nothing,
  type ReactiveController,
  type ReactiveControllerHost,
  type TemplateResult,
} from "lit";

import { showToast } from "@core/toast";
import { t } from "@shared/i18n";
import { cx } from "@/foundation/variants";
import type { HomeAssistant } from "@/types/home-assistant";

const ANSWER_MS = 5000;

/** What a {@link Toggle} needs to know from its card. */
export interface ToggleOptions {
  /** What it switches, for a screen reader. */
  name: () => string;
  /** On or off as Home Assistant has it. */
  current: () => boolean;
  set: (on: boolean) => Promise<unknown> | void;
  /** Asked first; without a yes nothing happens. */
  ask?: () => boolean;
  /** For what is never simply on or off: any change of this is an answer too. */
  answer?: () => unknown;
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

  private _before: unknown;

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
    if (this.busy || this._options.ask?.() === false) return;
    this._before = this._options.answer?.();
    const asked = !this._options.current();
    this._asked = asked;
    this._turn += 1;
    const turn = this._turn;
    const fail = (): void => {
      if (turn !== this._turn || !this.busy) return;
      this.settle();
      this._options.failed();
      this._host.requestUpdate();
    };
    this._timer = setTimeout(fail, ANSWER_MS);
    (async () => this._options.set(asked))().catch(fail);
    this._host.requestUpdate();
  };

  /** The answer is in when the state is the one asked for. */
  hostUpdate(): void {
    const { current, answer } = this._options;
    if (current() === this._asked || answer?.() !== this._before) this.settle();
  }

  /** The card is gone: nothing to say any more. */
  hostDisconnected(): void {
    this.settle();
  }

  /** From here on it is about something else: what was asked no longer counts. */
  settle(): void {
    clearTimeout(this._timer);
    this._asked = null;
  }
}

/** Say that this one didn't answer, at the bottom of the screen. */
export function noAnswer(hass: HomeAssistant | undefined, name: string): void {
  showToast({ message: t(hass, "switch.no_answer", { name }) });
}

/** A card with switches. */
type Host = ReactiveControllerHost & { hass?: HomeAssistant };

/**
 * The switches of a card, one per entity. Make it once; it gives the {@link Toggle} of an entity.
 * @param domain — whose `toggle` it calls
 */
export function entityToggles(
  host: Host,
  {
    ask,
    domain = "homeassistant",
  }: { ask?: () => boolean; domain?: string } = {},
): (id: string, name: string) => Toggle {
  const made = new Map<string, { toggle: Toggle; name: string }>();
  const stateOf = (id: string) => host.hass?.states[id];
  return (id, name) => {
    let known = made.get(id);
    if (!known) {
      const now = { name } as { toggle: Toggle; name: string };
      now.toggle = new Toggle(host, {
        name: () => now.name,
        current: () => ["on", "open"].includes(stateOf(id)?.state ?? ""),
        set: () => host.hass?.callService(domain, "toggle", { entity_id: id }),
        ask,
        // A cover is opening for a while, and a script is off again before anybody sees it.
        answer: () => {
          const st = stateOf(id);
          const plain = st?.state === "on" || st?.state === "off";
          return plain && !id.startsWith("script.") ? null : st;
        },
        failed: () => noAnswer(host.hass, now.name),
      });
      made.set(id, now);
      known = now;
    }
    known.name = name;
    return known.toggle;
  };
}

/**
 * The switch: 52 × 32 px in a tap area of 60 × 48. The knob is on the left when it's off, so it
 * doesn't depend on its color. Offline there is none.
 */
export function onOff({
  on,
  busy,
  name,
  press,
}: Pick<Toggle, "on" | "busy" | "name" | "press">): TemplateResult {
  return html`<button
    type="button"
    role="switch"
    class="-mr-1 flex h-[48px] w-[60px] flex-none cursor-pointer items-center justify-center rounded-box"
    aria-checked=${on ? "true" : "false"}
    aria-label=${name}
    aria-busy=${busy ? "true" : nothing}
    @click=${press}
  >
    <span
      class=${cx(
        "relative h-[32px] w-[52px] rounded-box transition-colors motion-reduce:transition-none",
        on ? "bg-mint" : "bg-track",
      )}
    >
      <span
        class=${cx(
          "absolute top-[6px] size-[20px] rounded-inner transition-[left] motion-reduce:transition-none",
          on ? "left-[26px] bg-bg" : "left-[6px] bg-muted",
        )}
      ></span>
    </span>
  </button>`;
}
