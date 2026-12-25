import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { property, query, state } from "lit/decorators.js";

import { registerElement } from "@core/register";
import { lockView } from "@core/view-reserve";
import { t } from "@shared/i18n";
import { ThemeController } from "@shared/theme-host";
import { twSheet } from "@shared/tw";
import { navigate } from "@shared/util";
import { atSheet, setWindowLevel } from "@shared/window-steps";
import type { HomeAssistant } from "@/types/home-assistant";

import { type } from "./type";

const SWIPE_AWAY = 80; // px
const CLOSING = 300; // ms, a little more than the movement in the styles

/** A text, or how to make it from the states of now, so it follows them while the window is open. */
export type Words<T = string> = T | ((hass: HomeAssistant) => T);

const say = <T>(words: Words<T>, hass?: HomeAssistant): T | undefined => {
  if (typeof words !== "function") return words;
  return hass ? (words as (hass: HomeAssistant) => T)(hass) : undefined;
};

/** What a window shows. */
export interface WindowSpec {
  /** Starts with the answer: "20.4° inside". */
  heading: Words;
  /** One line under it. */
  line?: Words<string | undefined>;
  content: TemplateResult;
  /** Stays in view under the content. */
  footer?: TemplateResult;
  /** Room for two columns on a desktop. */
  wide?: boolean;
  hass?: HomeAssistant;
  /** The entity it's about. */
  entity?: string;
  /** Hears of every new state while it's open. */
  update?: (hass: HomeAssistant) => void;
  /** Where the cards of Home Assistant in it get their data; without it the page. */
  source?: Element;
}

/** The look of a window, without how it opens. */
export const frameStyles = css`
  .panel {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    max-height: 80vh; /* as high as its content until then */
    max-height: 80dvh;
    color: var(--color-ink);
    background: var(--color-sheet);
    border: 1px solid var(--color-line);
    border-width: 1px 0 0;
    border-radius: 24px 24px 0 0;
    font-family:
      ui-sans-serif,
      system-ui,
      -apple-system,
      "Segoe UI",
      Roboto,
      sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .panel:focus-visible {
    outline: none;
  }
  .level {
    --window-end: calc(16px + env(safe-area-inset-bottom, 0px));

    display: flex;
    flex: 0 1 auto;
    flex-direction: column;
    min-height: 0;
  }
  .level[hidden] {
    display: none;
  }
  .grab {
    flex: none;
    width: 34px;
    height: 4px;
    margin: 12px auto 10px;
    border-radius: 2px;
    background: var(--color-grab, #3e4a4d);
  }
  .head {
    display: flex;
    flex: none;
    gap: 12px;
    align-items: flex-start;
    justify-content: space-between;
    padding: 0 16px 14px;
  }
  .grab,
  .head {
    touch-action: none;
  }
  .words {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .words p {
    margin: 2px 0 0;
    color: var(--color-ink2);
    white-space: pre-line;
  }
  .close,
  .back {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    padding: 0;
    color: var(--color-ink);
    cursor: pointer;
    background: var(--color-card2);
    border: 0;
    border-radius: 50%;
  }
  .content {
    flex: 0 1 auto;
    min-height: 0;
    padding: 2px 16px 16px;
    overflow: hidden auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: var(--color-line) transparent;
  }
  .content:focus-visible {
    outline-offset: -3px;
  }
  .foot {
    flex: none;
    padding: 12px 16px;
    border-top: 1px solid var(--color-line);
  }
  .level > :last-child {
    padding-bottom: var(--window-end);
  }
  @media (min-width: 640px) {
    .panel {
      border-width: 1px;
      border-radius: 24px;
    }
    .grab {
      visibility: hidden;
      height: 0;
      margin: 0 0 16px;
    }
  }
`;

const icon = (path: string): TemplateResult =>
  html`<svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.4"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d=${path}></path>
  </svg>`;

/** The buttons of a frame. */
interface FrameActions {
  close: () => void;
  /** Only for a window that was opened from another one. */
  back?: () => void;
  /** Another level is on top of it. */
  hidden?: boolean;
  /** The id of its title. */
  id?: string;
}

/** One level of a window: the title, the content that scrolls and the footer. */
export function windowFrame(
  spec: WindowSpec,
  { close, back, hidden = false, id = "heading" }: FrameActions,
): TemplateResult {
  const { content, footer, hass } = spec;
  const heading = say(spec.heading, hass);
  const line = say(spec.line, hass);
  return html`<div class="level" ?hidden=${hidden}>
    <div class="grab" aria-hidden="true"></div>
    <div class="head">
      ${
        back
          ? html`<button
              type="button"
              class="back"
              aria-label=${t(hass, "back.back")}
              @click=${back}
            >
              ${icon("M15 5l-7 7 7 7")}
            </button>`
          : nothing
      }
      <div class="words">
        ${
          heading
            ? html`<h2 id=${id} class=${type.heading}>${heading}</h2>`
            : nothing
        }
        ${line ? html`<p class=${type.small}>${line}</p>` : nothing}
      </div>
      <button
        type="button"
        class="close"
        aria-label=${t(hass, "sheet.close")}
        @click=${close}
      >
        ${icon("M6 6l12 12M18 6L6 18")}
      </button>
    </div>
    <div class="content" tabindex="0">${content}</div>
    ${footer ? html`<div class="foot">${footer}</div>` : nothing}
  </div>`;
}

const DIALOGS = [
  "ha-dialog",
  "ha-adaptive-dialog",
  "ha-bottom-sheet",
  "ha-md-dialog",
  "md-dialog",
  "wa-dialog",
  "wa-drawer",
  "dialog",
];

/**
 * Whether an event comes from a dialog that isn't the window at `host`: Home Assistant's own,
 * opened over it. That one keeps its Escape and its focus.
 * @param path — the event's composed path
 * @param host — the window
 */
export function otherDialog(path: EventTarget[], host: EventTarget): boolean {
  return path.slice(path.indexOf(host) + 1).some((target) => {
    const { localName, getAttribute } = target as Element;
    return (
      DIALOGS.includes(localName) ||
      (typeof getAttribute === "function" &&
        (target as Element).getAttribute("role") === "dialog")
    );
  });
}

// Through the shadow roots: the button in a card, not the card.
function focused(): HTMLElement | null {
  let el = document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return el as HTMLElement | null;
}

/** Whether the page behind the window stays where it is: Home Assistant's view, and the page. */
function lockPage(on: boolean): void {
  lockView(on);
  const { style, clientWidth } = document.documentElement;
  const bar = window.innerWidth > clientWidth;
  style.overflow = on ? "hidden" : "";
  style.scrollbarGutter = on && bar ? "stable" : "";
}

// The cards of Home Assistant ask the dashboard around them for its states. The window is outside
// it, so their question goes on from there.
function askThePage(e: Event, source?: Element): void {
  const from = source ?? document.querySelector("home-assistant");
  if (!from) return;
  e.stopPropagation();
  const { context, callback, subscribe, contextTarget } = e as Event &
    Record<string, unknown>;
  from.dispatchEvent(
    Object.assign(
      new Event("context-request", { bubbles: true, composed: true }),
      {
        context,
        callback,
        subscribe,
        contextTarget: contextTarget ?? e.composedPath()[0],
      },
    ),
  );
}

/** A level of the window, and what to go back to when the next one closes. */
interface Level {
  spec: WindowSpec;
  /** What had the focus when it opened: a button on the page, or a row of the level before. */
  opener: HTMLElement | null;
  /** How far it was scrolled when another level came on top. */
  scrolled: number;
}

/** The path of a link that Home Assistant can open itself, or null: another site, a new tab. */
function ownLink(e: MouseEvent): string | null {
  if (e.defaultPrevented || e.button) return null;
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  const link = e
    .composedPath()
    .find((el) => (el as Element).localName === "a") as HTMLAnchorElement;
  if (!link?.href || link.origin !== window.location.origin) return null;
  if ((link.target && link.target !== "_self") || link.download) return null;
  const { pathname, search, hash } = link;
  const here = window.location.pathname + window.location.search;
  return hash && pathname + search === here ? hash : pathname + search + hash;
}

/** The one window: a sheet from the bottom on a phone, in the middle on a desktop. */
@registerElement("fibbers-window")
export class FibbersWindow extends LitElement {
  static styles = [
    twSheet,
    frameStyles,
    css`
      :host {
        position: fixed;
        inset: 0;
        z-index: 9;
        display: none;
        pointer-events: none;
      }
      :host([shown]) {
        display: block;
      }
      :host([open]) {
        pointer-events: auto;
      }
      .backdrop {
        position: absolute;
        inset: 0;
        background: rgb(6 9 10 / 72%);
        opacity: 0;
        touch-action: none;
        transition: opacity 0.24s ease;
      }
      .panel {
        position: absolute;
        inset: auto 0 0;
        transform: translateY(100%);
        transition:
          transform 0.28s cubic-bezier(0.22, 1, 0.36, 1),
          opacity 0.2s ease;
      }
      :host([open]) .backdrop {
        opacity: 1;
      }
      :host([open]) .panel {
        transform: none;
      }
      @media (min-width: 640px) {
        .panel {
          inset: 0;
          width: min(460px, calc(100vw - 32px));
          height: fit-content;
          margin: auto;
          opacity: 0;
          transform: translateY(8px);
        }
        .panel.wide {
          width: min(760px, calc(100vw - 32px));
        }
        :host([open]) .panel {
          opacity: 1;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .backdrop,
        .panel {
          transition: none;
        }
      }
    `,
  ];

  /** The levels, the one in view last. */
  @state() private _levels: Level[] = [];

  @property({ type: Boolean, reflect: true }) open = false;

  @query(".panel") private _panel!: HTMLElement;

  private _emptied?: ReturnType<typeof setTimeout>;

  private _pressed: HTMLElement | null = null;

  private _dragFrom: number | null = null;

  /** The `#` it was opened at. */
  private _hash = "";

  /** For the theme and the texts. */
  @property({ attribute: false }) hass?: HomeAssistant;

  /** The entity of the level in view. */
  get entity(): string | undefined {
    return this.open ? this._levels.at(-1)?.spec.entity : undefined;
  }

  constructor() {
    super();
    this.addController(new ThemeController(this));
    this.addEventListener("click", this._onPress, true);
    this.addEventListener("click", this._onLink);
    this.addEventListener("context-request", (e) =>
      askThePage(e, this._levels.at(-1)?.spec.source),
    );
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.close();
  }

  /** Open it with this in it. From inside an open one it goes a level deeper. */
  show(spec: WindowSpec): void {
    clearTimeout(this._emptied);
    this.hass = spec.hass ?? this.hass;
    if (!this.open) {
      this._levels = [{ spec, opener: focused(), scrolled: 0 }];
      this.toggleAttribute("shown", true);
      this.getBoundingClientRect(); // so it moves into view from where it is now
      this.open = true;
      this._hash = window.location.hash;
      this._listen(true);
      lockPage(true);
    } else {
      this._levels.at(-1)!.scrolled = this._content?.scrollTop ?? 0;
      this._levels = [
        ...this._levels,
        { spec, opener: this._pressed ?? focused(), scrolled: 0 },
      ];
    }
    setWindowLevel(this._levels.length, this._leftAt);
    this.performUpdate(); // at once: nothing of the last one stays in view
    this.updateComplete.then(() => {
      this._content?.scrollTo(0, 0);
      this._panel.focus();
    });
  }

  /** The states as they are now. */
  refresh(hass: HomeAssistant): void {
    if (!this.open) return;
    this.hass = hass;
    this._levels.forEach(({ spec }) => spec.update?.(hass));
  }

  /** By the button, a tap next to it, a swipe down or another page: every level. */
  close = (): void => {
    if (!this.open) return;
    setWindowLevel(0, this._leftAt);
    this._finish();
  };

  /** One level back; from the first it closes. By the arrow and Escape. */
  back = (): void => {
    if (!this.open) return;
    const level = this._levels.length - 1;
    if (!level) {
      this.close();
      return;
    }
    setWindowLevel(level, this._leftAt);
    this._leftAt(level);
  };

  // The back button of the browser or the phone was used: this level is left.
  private _leftAt = (level: number): void => {
    if (!level) {
      this._finish();
      return;
    }
    const left = this._levels[level];
    if (!left) return;
    this._levels = this._levels.slice(0, level);
    this.updateComplete.then(() => {
      if (this._content)
        this._content.scrollTop = this._levels[level - 1].scrolled;
      if (left.opener?.isConnected) left.opener.focus({ preventScroll: true });
      else this._panel.focus();
    });
  };

  private _finish(): void {
    if (!this.open) return;
    this.open = false;
    this._listen(false);
    lockPage(false);
    this._levels[0].opener?.focus();
    // Its cards stop asking for data. Not on `transitionend`: closed before it moved, there is none.
    this._emptied = setTimeout(() => {
      this.toggleAttribute("shown", false);
      this._levels = [];
    }, CLOSING);
  }

  /** The part that scrolls, of the level in view. */
  private get _content(): Element | null {
    return this.renderRoot.querySelector(".level:not([hidden]) .content");
  }

  private _listen(on: boolean): void {
    const change = on ? "addEventListener" : "removeEventListener";
    window[change]("keydown", this._onKey as EventListener);
    window[change]("focusin", this._onFocus);
    window[change]("location-changed", this.close);
    window[change]("hashchange", this.moved as unknown as EventListener);
  }

  /**
   * The page went to another `#`: whether that's so. The browser may tell it late, when the page is
   * somewhere else again. At the address of a sheet the step is the sheet's.
   */
  moved = ({ newURL }: HashChangeEvent): boolean => {
    if (newURL !== window.location.href) return false;
    if (this.open && window.location.hash === this._hash) return false;
    if (atSheet()) this._finish();
    else this.close();
    return true;
  };

  private _onKey = (e: KeyboardEvent): void => {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    if (!otherDialog(e.composedPath(), this)) this.back();
  };

  // What gets the focus behind it, with Shift and Tab, gives it back to the window.
  private _onFocus = (e: Event): void => {
    const path = e.composedPath();
    if (!path.includes(this) && !otherDialog(path, this)) this._panel.focus();
  };

  // A finger keeps its events on what it touched first, so nothing has to be captured.
  private _dragStart(e: PointerEvent): void {
    if (e.pointerType === "mouse" || window.innerWidth >= 640) return;
    this._dragFrom = e.clientY;
    this._panel.style.transition = "none";
  }

  private _drag(e: PointerEvent): void {
    if (this._dragFrom === null) return;
    const down = Math.max(0, e.clientY - this._dragFrom);
    this._panel.style.transform = `translateY(${down}px)`;
  }

  private _dragEnd(e: PointerEvent): void {
    if (this._dragFrom === null) return;
    const down = e.clientY - this._dragFrom;
    this._dragFrom = null;
    this._panel.style.transition = "";
    this._panel.style.transform = "";
    if (e.type === "pointerup" && down > SWIPE_AWAY) this.close();
  }

  render(): TemplateResult {
    return html`<div
        class="backdrop"
        aria-hidden="true"
        @click=${this.close}
      ></div>
      <div
        class="panel ${this._levels.at(-1)?.spec.wide ? "wide" : ""}"
        role="dialog"
        aria-modal="true"
        aria-labelledby="heading-${this._levels.length}"
        aria-label=${this._levels.at(-1)?.spec.heading ? nothing : "Dialog"}
        tabindex="-1"
        @pointerdown=${this._onPointerDown}
        @pointermove=${this._drag}
        @pointerup=${this._dragEnd}
        @pointercancel=${this._dragEnd}
      >
        ${this._levels.map(({ spec }, n) =>
          windowFrame(
            { ...spec, hass: this.hass },
            {
              close: this.close,
              back: n ? this.back : undefined,
              hidden: n < this._levels.length - 1,
              id: `heading-${n + 1}`,
            },
          ),
        )}
      </div>
      <!-- The last stop of Tab, before it leaves the page. -->
      <div tabindex="0" @focus=${() => this._panel.focus()}></div>`;
  }

  // Home Assistant would add a step for a link, on top of that of the window.
  private _onLink = (e: MouseEvent): void => {
    const path = ownLink(e);
    if (!path) return;
    e.preventDefault();
    navigate(path);
  };

  // Safari doesn't give a button the focus when it's tapped.
  private _onPress = (e: MouseEvent): void => {
    this._pressed =
      (e
        .composedPath()
        .find((el) =>
          (el as Element).matches?.("button, a[href], [role=button]"),
        ) as HTMLElement) ?? null;
  };

  // Only by the bar and the title: the content scrolls.
  private _onPointerDown(e: PointerEvent): void {
    if ((e.target as Element).closest(".grab, .head")) this._dragStart(e);
  }
}

let shared: FibbersWindow | null = null;

/**
 * Open the window with this in it. From inside a window it goes a level deeper: back returns to the
 * one before, at the same place.
 * @param spec — what it shows
 */
export function openWindow(spec: WindowSpec): void {
  shared ??= document.createElement("fibbers-window");
  if (!shared.isConnected) document.body.append(shared);
  shared.show(spec);
}

/** One level back; from the first it closes. */
export const backInWindow = (): void => shared?.back();

/** Close it, with every level. */
export const closeWindow = (): void => shared?.close();

/** The page went to another `#`; false when that's old news or the open window's own. */
export const windowMoved = (e: HashChangeEvent): boolean => {
  shared ??= document.createElement("fibbers-window");
  return shared.moved(e);
};

/** Keep the open window up to date. */
export const updateWindow = (hass: HomeAssistant): void =>
  shared?.refresh(hass);

/** The entity the open window is about. */
export const windowEntity = (): string | undefined => shared?.entity;

declare global {
  interface HTMLElementTagNameMap {
    "fibbers-window": FibbersWindow;
  }
}
