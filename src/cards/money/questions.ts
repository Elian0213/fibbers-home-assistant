/* ================================================================== *
 * fibbers-questions — "What does the system not know yet?" The shops
 * whose payments of the last three months have no category yet, most
 * money first: each with what went there and a button that gives the shop
 * a category. From bank_query (admin only), until Fibbers Bridge keeps a
 * list of open questions itself.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import type { BankQueryRow } from "./bank-api";
import { openFinanceDialog } from "./finance/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { euros } from "./finance/format";
import { actionButton, cardTitle } from "./finance/parts";
import { CATCH_ALL } from "./finance/payments";
import { BridgeQuery } from "./finance/store";

export interface QuestionsConfig extends FinanceCardConfig {
  /** How many questions at most, 1–5 (default 3). */
  count?: number;
}

const SCHEMA = [
  { name: "count", selector: { number: { min: 1, max: 5, mode: "box" } } },
];

/** Shops without a category, as questions. */
@customElement("fibbers-questions")
export class FibbersQuestions extends FinanceCard<QuestionsConfig> {
  protected readonly grid = { columns: 4, rows: 5 };

  private _shops = new BridgeQuery(this, () =>
    this.config
      ? [
          "bank_query",
          {
            range: { months: 3 },
            categories: [CATCH_ALL],
            group_by: ["shop"],
            order: "total",
            limit: this.config.count ?? 3,
          },
        ]
      : null,
  );

  static getStubConfig(): QuestionsConfig {
    return { type: "custom:fibbers-questions" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** `count` must be 1–5. */
  protected configProblem(config: QuestionsConfig): string | null {
    const n = config.count;
    if (n != null && !(Number.isInteger(n) && n >= 1 && n <= 5))
      return "`count` must be 1–5";
    return null;
  }

  /** None: the card follows its query. */
  protected watched(): string[] {
    return [];
  }

  /** The question, then one block per shop. */
  protected content(): TemplateResult {
    const hl = this.hass;
    return html`${cardTitle(t(hl, "money.questions.title"))}
    ${this.withQuery(this._shops, ({ rows }) =>
      rows.length
        ? html`<ul class="m-0 grid list-none gap-4 p-0">
            ${rows.map((r) => html`<li>${this._question(r)}</li>`)}
          </ul>`
        : html`<p class="m-0 text-[15px] text-ink2">
            ${t(hl, "money.questions.none")}
          </p>`,
    )}`;
  }

  private _question(r: BankQueryRow): TemplateResult {
    const hl = this.hass;
    const shop = r.key.shop ?? "";
    return html`<div class="grid justify-items-start gap-1.5">
      <h3 class="m-0 text-[15px] font-semibold text-ink">
        ${t(hl, "money.questions.what", { shop })}
      </h3>
      <p class="m-0 text-[13.5px] text-ink2">
        ${t(hl, "money.questions.why", {
          amount: euros(hl, r.total),
          count: r.count,
        })}
      </p>
      ${actionButton(t(hl, "money.questions.pick"), () =>
        openFinanceDialog(this, "change-category", {
          title: t(hl, "money.change.title"),
          subtitle: shop,
          params: { shop },
        }),
      )}
    </div>`;
  }
}
