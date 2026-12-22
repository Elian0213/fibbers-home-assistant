/* ================================================================== *
 * fibbers-questions — what the bridge doesn't know yet, a few at a time
 * and in its order: whether money that came in is a salary, an account is
 * the household's own, a large payment is a one-off, and which category a
 * shop has. The amount opens the payments behind the question. A bridge
 * without `questions` has the accounts (account_questions) and the shops
 * whose payments of the last three months have no category (bank_query).
 * Admin only.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import {
  asksAccounts,
  asksQuestions,
  errorText,
  type BankQueryResult,
  type BankQueryRow,
  type Question,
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

/** The questions with their answers. */
@customElement("fibbers-questions")
export class FibbersQuestions extends FinanceCard<QuestionsConfig> {
  protected readonly grid = { rows: 5 };

  @state() private _busy = false;

  @state() private _problem = "";

  private _questions = new BridgeQuery(this, () =>
    asksQuestions(this.hass) ? ["questions", {}] : null,
  );

  private _own = new BridgeQuery(this, () =>
    asksAccounts(this.hass) && !asksQuestions(this.hass)
      ? ["account_questions", {}]
      : null,
  );

  private _shops = new BridgeQuery(this, () =>
    this.config && !asksQuestions(this.hass)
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

  private async _answer(question: string, yes: boolean): Promise<void> {
    const hl = this.hass;
    if (!hl || this._busy) return;
    this._busy = true;
    this._problem = "";
    try {
      if (asksQuestions(hl))
        await bridgeWrite(hl, "answer_question", { question, yes });
      else
        await bridgeWrite(hl, "answer_account_question", {
          question,
          own: yes,
        });
    } catch (e) {
      this._problem = errorText(e);
    } finally {
      this._busy = false;
    }
  }

  /** The bridge's questions, or else the accounts and then the shops. */
  protected content(): TemplateResult {
    const hl = this.hass;
    // The insights card leads here and moves the focus along.
    return html`${cardTitle(t(hl, "money.questions.title"), nothing, {
      focusable: true,
    })}
    ${
      asksQuestions(hl)
        ? this.withQuery(this._questions, ({ questions }) =>
            this._list(questions.map((q) => this._asked(q))),
          )
        : this.withQuery(this._shops, (shops) => this._older(shops))
    }`;
  }

  private _older(shops: BankQueryResult): TemplateResult {
    // Together, or the shops move down when the accounts come in.
    if (this._own.loading && !this._own.value) return this.loading();
    const own = asksAccounts(this.hass)
      ? (this._own.value?.questions ?? [])
      : [];
    return this._list([
      ...own.map((q) => this._asked({ ...q, kind: "own_account" })),
      ...shops.rows.map((r) => this._shop(r, shops.range)),
    ]);
  }

  private _list(questions: (TemplateResult | null)[]): TemplateResult {
    const shown = questions.filter((q) => q != null).slice(0, this._count);
    if (!shown.length) return this.empty(t(this.hass, "money.questions.none"));
    return html`<ul class="m-0 grid list-none grid-cols-1 p-0">
        ${shown}
      </ul>
      ${
        this._problem
          ? html`<p class="m-0 text-[14px] text-red" role="alert">
              ${this._problem}
            </p>`
          : nothing
      }`;
  }

  /** One of the bridge's questions; null for a kind only a newer card knows. */
  private _asked(q: Question): TemplateResult | null {
    const hl = this.hass;
    const payments = {
      ...this._behind(q.name, q.total, q.count),
      params: { question: q.id },
    };
    const yesOrNo = (text: string): TemplateResult =>
      this._question(text, q.total, payments, [
        {
          label: t(hl, "money.questions.yes"),
          onTap: () => this._answer(q.id, true),
        },
        {
          label: t(hl, "money.questions.no"),
          onTap: () => this._answer(q.id, false),
        },
      ]);
    switch (q.kind) {
      case "salary":
        return yesOrNo(t(hl, "money.questions.salary", { person: q.person }));
      case "own_account":
        return yesOrNo(t(hl, "money.questions.own", { name: q.name }));
      case "one_off":
        return yesOrNo(t(hl, "money.questions.one_off", { name: q.name }));
      case "category":
        return this._what(q.name, q.total, payments);
      default:
        return null;
    }
  }

  private _shop(
    { key, total, count }: BankQueryRow,
    { start, end }: BankQueryResult["range"],
  ): TemplateResult {
    const shop = key.shop ?? "";
    return this._what(shop, total, {
      ...this._behind(shop, total, count),
      params: { start, end, category: CATCH_ALL, search: shop },
    });
  }

  private _what(
    shop: string,
    total: number,
    payments: DialogSpec,
  ): TemplateResult {
    const hl = this.hass;
    return this._question(
      t(hl, "money.questions.what", { shop }),
      total,
      payments,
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
