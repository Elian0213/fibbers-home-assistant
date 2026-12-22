/* ================================================================== *
 * fibbers-questions — what the bridge doesn't know yet, a few at a time:
 * whether an account that looks like savings is the household's own
 * (account_questions), then which category the shops have whose payments
 * of the last three months have none, most money first (bank_query). The
 * amount opens the payments behind the question. Admin only.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import {
  asksAccounts,
  errorText,
  type AccountQuestion,
  type BankQueryResult,
  type BankQueryRow,
} from "./bank-api";
import type { DialogSpec } from "./finance/dialog";
import { openFinanceDialog } from "./finance/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { euros, exactEuros } from "./finance/format";
import { icon } from "./finance/icons";
import { actionButton, cardTitle } from "./finance/parts";
import { CATCH_ALL } from "./finance/payments";
import { BridgeQuery, bridgeWrite } from "./finance/store";

export interface QuestionsConfig extends FinanceCardConfig {
  /** How many questions at most, 1–5 (default 3). */
  count?: number;
}

const SCHEMA = [
  { name: "count", selector: { number: { min: 1, max: 5, mode: "box" } } },
];

const DEFAULT_COUNT = 3;

interface Answer {
  label: string;
  onTap: () => void;
}

/** Whose an account is, and what a shop is. */
@customElement("fibbers-questions")
export class FibbersQuestions extends FinanceCard<QuestionsConfig> {
  protected readonly grid = { rows: 5 };

  @state() private _busy = false;

  @state() private _problem = "";

  private _own = new BridgeQuery(this, () =>
    asksAccounts(this.hass) ? ["account_questions", {}] : null,
  );

  private _shops = new BridgeQuery(this, () =>
    this.config
      ? [
          "bank_query",
          {
            range: { months: 3 },
            categories: [CATCH_ALL],
            group_by: ["shop"],
            order: "total",
            limit: this._count,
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

  /** None: the card follows its queries. */
  protected watched(): string[] {
    return [];
  }

  private get _count(): number {
    return this.config.count ?? DEFAULT_COUNT;
  }

  private async _answer(question: string, own: boolean): Promise<void> {
    const hl = this.hass;
    if (!hl || this._busy) return;
    this._busy = true;
    this._problem = "";
    try {
      await bridgeWrite(hl, "answer_account_question", { question, own });
    } catch (e) {
      this._problem = errorText(e);
    } finally {
      this._busy = false;
    }
  }

  /** The accounts, then the shops. */
  protected content(): TemplateResult {
    const hl = this.hass;
    return html`${cardTitle(t(hl, "money.questions.title"))}
    ${this.withQuery(this._shops, (shops) => {
      // Together, or the shops move down when the accounts come in.
      if (this._own.loading && !this._own.value) return this.loading();
      const own = asksAccounts(hl) ? (this._own.value?.questions ?? []) : [];
      const questions = [
        ...own.map((q) => this._account(q)),
        ...shops.rows.map((r) => this._shop(r, shops.range)),
      ].slice(0, this._count);
      if (!questions.length) return this.empty(t(hl, "money.questions.none"));
      return html`<ul class="m-0 grid list-none grid-cols-1 p-0">
          ${questions}
        </ul>
        ${
          this._problem
            ? html`<p class="m-0 text-[14px] text-red" role="alert">
                ${this._problem}
              </p>`
            : nothing
        }`;
    })}`;
  }

  private _account({
    id,
    name,
    total,
    count,
  }: AccountQuestion): TemplateResult {
    const hl = this.hass;
    return this._question(
      t(hl, "money.questions.own", { name }),
      total,
      { ...this._behind(name, total, count), params: { question: id } },
      [
        {
          label: t(hl, "money.questions.yes"),
          onTap: () => this._answer(id, true),
        },
        {
          label: t(hl, "money.questions.no"),
          onTap: () => this._answer(id, false),
        },
      ],
    );
  }

  private _shop(
    { key, total, count }: BankQueryRow,
    { start, end }: BankQueryResult["range"],
  ): TemplateResult {
    const hl = this.hass;
    const shop = key.shop ?? "";
    const payments = this._behind(shop, total, count);
    return this._question(
      t(hl, "money.questions.what", { shop }),
      total,
      {
        ...payments,
        params: { start, end, category: CATCH_ALL, search: shop },
      },
      [
        {
          label: t(hl, "money.questions.pick"),
          onTap: () =>
            openFinanceDialog(this, "change-category", {
              ...payments,
              title: t(hl, "money.change.title", { shop }),
              params: { shop },
            }),
        },
      ],
    );
  }

  // "Corner Kiosk", "€38.40 in 4 payments": the heading of a window.
  private _behind(title: string, total: number, count: number): DialogSpec {
    const amount = exactEuros(this.hass, total);
    return {
      title,
      subtitle: t(this.hass, "money.questions.why", { amount, count }),
    };
  }

  private _question(
    text: string,
    total: number,
    payments: DialogSpec,
    answers: Answer[],
  ): TemplateResult {
    return html`<li
      class="grid grid-cols-1 gap-2 border-b border-line pb-4 pt-2 last:border-b-0 last:pb-0"
    >
      <div class="flex items-center justify-between gap-x-3">
        <h3
          class="m-0 min-w-0 flex-1 text-[15px] font-semibold leading-snug text-ink"
        >
          ${text}
        </h3>
        <button
          type="button"
          class="${cx(
            "flex min-h-[var(--fib-hit)] shrink-0 items-center gap-2 border-0 bg-transparent p-0 text-[15px] font-semibold tabular-nums text-ink",
            pressable({ hover: "bright" }),
          )}"
          @click=${() => openFinanceDialog(this, "payments", payments)}
        >
          ${euros(this.hass, total)}${icon("open", { cls: "text-ink2" })}
        </button>
      </div>
      <div class="flex gap-2.5">
        ${answers.map((a) => actionButton(a.label, a.onTap, "flex-1"))}
      </div>
    </li>`;
  }
}
