import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, query } from "lit/decorators.js";

import { lockView } from "@core/view-reserve";
import { t } from "@shared/i18n";
import { ThemeController } from "@shared/theme-host";
import { twSheet } from "@shared/tw";
import type { HomeAssistant } from "@/types/home-assistant";

import { BackButton } from "./back-button";
import { type } from "./type";

const SWIPE_AWAY = 80; // px
const CLOSING = 300; // ms, a little more than the movement in the styles

/** What a window shows. */
export interface WindowSpec {
  /** Starts with the answer: "20.4° inside". */
  heading: string;
  /** One line under it. */
  line?: string;
  content: TemplateResult;
  /** Stays in view under the content. */
  footer?: TemplateResult;
  /** Room for two columns on a desktop. */
  wide?: boolean;
  hass?: HomeAssistant;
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
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .words p {
    margin: 2px 0 0;
    color: var(--color-ink2);
  }
  .close {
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
  .panel > :last-child {
    padding-bottom: calc(16px + env(safe-area-inset-bottom, 0px));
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

/**
 * The title, the content that scrolls and the footer.
 * @param spec — what it shows
 * @param close — for the button
 */
export function windowFrame(
  { heading, line, content, footer, hass }: WindowSpec,
  close: () => void,
): TemplateResult {
  return html`<div class="grab" aria-hidden="true"></div>
    <div class="head">
      <div class="words">
        <h2 id="heading" class=${type.heading}>${heading}</h2>
        ${line ? html`<p class=${type.small}>${line}</p>` : nothing}
      </div>
      <button
        type="button"
        class="close"
        aria-label=${t(hass, "sheet.close")}
        @click=${close}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.4"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M6 6l12 12M18 6L6 18"></path>
        </svg>
      </button>
    </div>
    <div class="content" tabindex="0">${content}</div>
    ${footer ? html`<div class="foot">${footer}</div>` : nothing}`;
}

const DIALOGS = ["ha-dialog", "ha-md-dialog", "md-dialog", "dialog"];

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

/** The one window: a sheet from the bottom on a phone, in the middle on a desktop. */
@customElement("fibbers-window")
export class FibbersWindow extends LitElement {
  static styles = [
    twSheet,
    frameStyles,
    css`
      /* Hidden by visibility, so it also moves out of view without a timer. */
      :host {
        position: fixed;
        inset: 0;
        z-index: 9;
        visibility: hidden;
        transition: visibility 0s 0.28s;
      }
      :host([open]) {
        visibility: visible;
        transition-delay: 0s;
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
        :host,
        .backdrop,
        .panel {
          transition: none;
        }
      }
    `,
  ];

  @property({ attribute: false }) spec?: WindowSpec;

  @property({ type: Boolean, reflect: true }) open = false;

  @query(".panel") private _panel!: HTMLElement;

  private _opener: HTMLElement | null = null;

  private _emptied?: ReturnType<typeof setTimeout>;

  private _dragFrom: number | null = null;

  private _back = new BackButton(() => this.close());

  /** For the theme. */
  get hass(): HomeAssistant | undefined {
    return this.spec?.hass;
  }

  constructor() {
    super();
    this.addController(new ThemeController(this));
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.open) this._behind(false);
    this.open = false;
  }

  willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("open") && this.open) this._opener = focused();
  }

  updated(changed: PropertyValues<this>): void {
    if (!changed.has("open")) return;
    if (this.open || changed.get("open")) this._behind(this.open);
    clearTimeout(this._emptied);
    if (this.open) this._panel.focus();
    else if (changed.get("open")) {
      this._opener?.focus();
      this._opener = null;
      // Its cards stop asking for data. Not on `transitionend`: closed before it moved, there is none.
      this._emptied = setTimeout(() => {
        this.spec = undefined;
      }, CLOSING);
    }
  }

  /** By the button, Escape, the back button, a tap next to it, a swipe down or another page. */
  close = (): void => {
    this.open = false;
  };

  /** What an open window does to the page behind it. */
  private _behind(open: boolean): void {
    this._listen(open);
    lockPage(open);
    if (open) this._back.open();
    else this._back.close();
  }

  private _listen(on: boolean): void {
    const change = on ? "addEventListener" : "removeEventListener";
    window[change]("keydown", this._onKey as EventListener);
    window[change]("focusin", this._onFocus);
    window[change]("location-changed", this.close);
  }

  private _onKey = (e: KeyboardEvent): void => {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    if (!otherDialog(e.composedPath(), this)) this.close();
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
    const { spec } = this;
    return html`<div
        class="backdrop"
        aria-hidden="true"
        @click=${this.close}
      ></div>
      <div
        class="panel ${spec?.wide ? "wide" : ""}"
        role="dialog"
        aria-modal="true"
        aria-labelledby="heading"
        tabindex="-1"
        @pointerdown=${this._onPointerDown}
        @pointermove=${this._drag}
        @pointerup=${this._dragEnd}
        @pointercancel=${this._dragEnd}
      >
        ${spec ? windowFrame(spec, this.close) : nothing}
      </div>
      <!-- The last stop of Tab, before it leaves the page. -->
      <div tabindex="0" @focus=${() => this._panel.focus()}></div>`;
  }

  // Only by the bar and the title: the content scrolls.
  private _onPointerDown(e: PointerEvent): void {
    if ((e.target as Element).closest(".grab, .head")) this._dragStart(e);
  }
}

let shared: FibbersWindow | null = null;

/**
 * Open the window with this in it; one that is open already changes to it.
 * @param spec — what it shows
 */
export function openWindow(spec: WindowSpec): void {
  shared ??= document.createElement("fibbers-window");
  if (!shared.isConnected) document.body.append(shared);
  shared.spec = spec;
  shared.open = true;
}

declare global {
  interface HTMLElementTagNameMap {
    "fibbers-window": FibbersWindow;
  }
}
