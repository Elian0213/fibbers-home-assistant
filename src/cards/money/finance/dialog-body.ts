/* ================================================================== *
 * dialog-body — opening the finance dialog, and the base of its bodies.
 * A body is a FinanceCard without the card surface (the dialog has its
 * own), so it gets the same states, store queries and re-render rules.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { openModal } from "@core/body-sheet";
import { inEditor } from "@core/in-editor";
import { t } from "@shared/i18n";
import type { HomeAssistant } from "@/types/home-assistant";

import { dialogCard, page, type DialogKind, type DialogSpec } from "./dialog";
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
  openModal({
    title,
    subtitle,
    cards: [dialogCard(kind, params)],
    hass: opener.hass,
    wide,
  });
}

/** Base of a dialog body: a finance card drawn without its own surface. */
export abstract class DialogBody<
  C extends FinanceCardConfig = FinanceCardConfig,
> extends FinanceCard<C> {
  // A dialog grows with its content; this only sizes the loading state.
  protected readonly grid: GridSize = { columns: 12, rows: 4 };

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

  render(): TemplateResult {
    if (!this.config) return html``;
    return html`<div class="grid gap-3">${this.content()}</div>`;
  }
}
