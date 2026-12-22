/* ================================================================== *
 * dialog-body — opening the finance dialog, and the base of its bodies.
 * A body is a FinanceCard without the card surface (the dialog has its
 * own), so it gets the same states, store queries and re-render rules.
 * ================================================================== */
import { css, html, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { closeModal, openModal } from "@core/body-sheet";
import { inEditor } from "@core/in-editor";
import { t } from "@shared/i18n";
import type { HomeAssistant } from "@/types/home-assistant";

import {
  dialogCard,
  page,
  type DialogKind,
  type DialogSpec,
  type OpenDialog,
} from "./dialog";
import { FinanceCard, type FinanceCardConfig } from "./finance-card";
import type { GridSize } from "./grid";
import { actionButton } from "./parts";

/**
 * Open the finance dialog with the body `kind`. Does nothing in the
 * dashboard editor, where a tap must not open anything.
 * @param opener — the card that was tapped; focus returns to it on close
 */
export function openFinanceDialog(
  opener: HTMLElement & { hass?: HomeAssistant },
  kind: DialogKind,
  { title, subtitle, params, wide }: DialogSpec,
): void {
  if (!opener.hass || inEditor(opener)) return;
  // The body knows how it was opened, so a dialog opened over it can
  // reopen it on the way back.
  const dialog: OpenDialog = { kind, title, subtitle, params, wide };
  openModal({
    title,
    subtitle,
    cards: [dialogCard(kind, { ...params, dialog })],
    hass: opener.hass,
    wide,
  });
}

/** Config keys every dialog body gets. */
export interface DialogBodyConfig extends FinanceCardConfig {
  /** How this dialog was opened. */
  dialog?: OpenDialog;
  /** The dialog this one was opened over, to go back to. */
  back?: OpenDialog;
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
            <span class="text-[13px] text-ink2"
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
   * Open `kind` over this dialog, one level deep; it leads back here.
   */
  protected openOver(kind: DialogKind, spec: DialogSpec): void {
    openFinanceDialog(this, kind, {
      ...spec,
      params: { ...spec.params, back: this.config.dialog },
    });
  }

  /** Whether a dialog opened over another starts with a way back to it. */
  protected readonly backButton: boolean = true;

  /** Back to the dialog this one was opened over, or else close. */
  protected done(): void {
    const { back } = this.config;
    if (back) openFinanceDialog(this, back.kind, back);
    else closeModal();
  }

  /** What stays in view under the content: buttons, or the result of a sum. */
  protected footer(): TemplateResult | null {
    return null;
  }

  render(): TemplateResult {
    if (!this.config) return html``;
    const back = this.backButton && this.config.back;
    const footer = this.footer();
    return html`<div class="grid grid-cols-1 gap-5">
      ${
        back
          ? html`<div>
              ${actionButton(t(this.hass, "money.dialog.back"), () =>
                this.done(),
              )}
            </div>`
          : ""
      }${this.content()}
      ${
        footer
          ? html`<div
              class="sticky -bottom-1.5 -mx-4 -mb-1.5 grid grid-cols-1 gap-2.5 border-t border-line bg-sheet px-4 pb-1.5 pt-3"
            >
              ${footer}
            </div>`
          : ""
      }
    </div>`;
  }
}
