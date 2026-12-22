/* ================================================================== *
 * invisible-card — the base of the cards that take no room in a view
 * (fibbers-nav, fibbers-sheet): their UI lives in a document.body portal.
 * Outside the editor the card hides itself the way Home Assistant's own
 * conditional and markdown cards do, so its <hui-card> wrapper and its grid
 * cell collapse while the rest of the section stays. In the editor (`preview`)
 * it shows an inert mock of what it configures instead.
 * ================================================================== */
import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import { property } from "lit/decorators.js";

// The mock's surface: HA's own theme variables, so it follows the editor's
// light/dark mode without pulling Tailwind into a card that has no UI.
const FRAME =
  "background:var(--card-background-color);" +
  "border:1px solid var(--divider-color);border-radius:14px";

/**
 * The inert preview surface of an invisible card.
 * @param layout — extra inline style for the frame (display, gap, padding)
 * @param inner — the mock's content
 */
export const mockFrame = (layout: string, inner: unknown): TemplateResult =>
  html`<div style="${FRAME};${layout}">${inner}</div>`;

/** Base class: subclasses implement `previewMock()` and their own card API. */
export abstract class InvisibleCard extends LitElement {
  @property({ type: Boolean, reflect: true }) preview = false;

  /**
   * Read by <hui-card>: keep this element connected while it is hidden, so the
   * card's portal registration (bar, sheet) survives.
   */
  connectedWhileHidden = true;

  static styles = css`
    :host {
      display: block;
    }
  `;

  /** The inert mock shown in the card picker and the dashboard editor. */
  protected abstract previewMock(): TemplateResult;

  // Hidden everywhere but the editor. <hui-card> reads `hidden` off its child
  // and re-checks it on `card-visibility-changed`, then hides itself and its
  // grid cell.
  protected willUpdate(): void {
    const hide = !this.preview;
    if (this.hidden === hide) return;
    this.hidden = hide;
    this.style.display = hide ? "none" : "";
    this.dispatchEvent(
      new CustomEvent("card-visibility-changed", {
        detail: { value: !hide },
        bubbles: true,
        composed: true,
      }),
    );
  }

  render(): TemplateResult | typeof nothing {
    return this.preview ? this.previewMock() : nothing;
  }

  getCardSize(): number {
    return 1;
  }

  // Only the editor shows the cell (with the mock), so give the mock the width.
  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
