/* Opening the finance dialog, and the base of its bodies. A body is a FinanceCard
 * without the card surface (the dialog has its own), so it gets the same states, store
 * queries and re-render rules. */
import { css, html, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { backInWindow } from "@/foundation/window";
import { openCards } from "@/foundation/window-cards";
import { inEditor } from "@core/in-editor";
import { t } from "@shared/i18n";
import type { HomeAssistant } from "@/types/home-assistant";

import {
  DIALOG_MARKS,
  dialogCard,
  page,
  type DialogKind,
  type DialogSpec,
} from "./dialog";
import { FinanceCard, type FinanceCardConfig } from "./finance-card";
import type { GridSize } from "./grid";
import { actionButton } from "./parts";

/**
 * Open the window with the body `kind`; from inside a window it goes a level deeper. Does nothing in the
 * dashboard editor, where a tap must not open anything.
 * @param opener — the card that was tapped; focus returns to it on close
 */
export function openFinanceDialog(
  opener: HTMLElement & { hass?: HomeAssistant },
  kind: DialogKind,
  { title, subtitle, params, wide }: DialogSpec,
): void {
  if (!opener.hass || inEditor(opener)) return;
  openCards({
    heading: title,
    line: subtitle,
    icon: DIALOG_MARKS[kind],
    cards: [dialogCard(kind, { ...params, title, subtitle })],
    hass: opener.hass,
    wide,
  });
}

/** Config keys every dialog body gets. */
export interface DialogBodyConfig extends FinanceCardConfig {
  /** What it was opened with. */
  title?: string;
  subtitle?: string;
}

/** Base of a dialog body: a finance card drawn without its own surface. */
export abstract class DialogBody<
  C extends DialogBodyConfig = DialogBodyConfig,
> extends FinanceCard<C> {
  // As wide as the sheet, so the footer can reach its edges. The sheet's own
  // reset outranks a :host rule, unless that is important.
  static styles = [
    ...FinanceCard.styles,
    css`
      :host {
        margin: 0 -16px !important;
        padding: 0 16px !important;
      }

      /* What the keyboard reaches scrolls clear of the footer. */
      :is(button, input):not(.sticky *) {
        scroll-margin-bottom: 160px;
      }
    `,
  ];

  // A dialog grows with its content; this only sizes the loading state.
  protected readonly grid: GridSize = { rows: 4 };

  /** How often "Load more" was pressed in this body's list. */
  @state() protected pages = 0;

  /** The rows to show and, when more wait, the "Load more" button. */
  protected paged<T>(rows: T[], row: (r: T) => TemplateResult): TemplateResult {
    const { shown, more } = page(rows, this.pages);
    return html`${shown.map(row)}
    ${
      more
        ? html`<div class="flex items-center justify-between gap-3 pt-2">
            <span class="text-[13px] text-muted"
              >${t(this.hass, "money.dialog.shown", {
                shown: shown.length,
                total: rows.length,
              })}</span
            >
            ${actionButton(t(this.hass, "money.dialog.more"), () => {
              this.pages += 1;
            })}
          </div>`
        : ""
    }`;
  }

  /**
   * Back to the window this one was opened from, or else close. Not when the reader left already,
   * while it was saving.
   */
  protected done(): void {
    if (this.isConnected) backInWindow();
  }

  /** What stays in view under the content: buttons, or the result of a sum. */
  protected footer(): TemplateResult | null {
    return null;
  }

  render(): TemplateResult {
    if (!this.config) return html``;
    const footer = this.footer();
    return html`<div class="grid grid-cols-1 gap-5">
      ${this.content()}
      ${
        footer
          ? html`<div
              class="sticky bottom-[calc(-1*var(--window-end))] -mx-4 mb-[calc(-1*var(--window-end))] grid grid-cols-1 gap-2.5 border-t border-line bg-card px-4 pb-[var(--window-end)] pt-3"
            >
              ${footer}
            </div>`
          : ""
      }
    </div>`;
  }
}
