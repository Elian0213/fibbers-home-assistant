/* What the bridge doesn't know yet, a few at a time and in its order: whether money that
 * came in is a salary, an account is the household's own, a large payment is a one-off,
 * and which category a shop has. The amount opens the payments behind the question.
 * Admin only. */
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@/foundation/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { errorText, type Question } from "./bank-api";
import type { DialogSpec } from "./lib/dialog";
import { openFinanceDialog } from "./lib/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./lib/finance-card";
import { euros, exactEuros } from "./lib/format";
import { icon } from "./lib/icons";
import { askedHere } from "./lib/open-questions";
import { actionButton, cardTitle } from "./lib/parts";
import { BridgeQuery, bridgeWrite } from "./lib/store";

interface QuestionsConfig extends FinanceCardConfig {
  /** How many questions at most, 1–5 (default 1). */
  count?: number;
  /**
   * False leaves out which category a shop has when the money list asks it: a
   * shop with only payments from before this pay period is still asked here.
   */
  categories?: boolean;
}

const SCHEMA = [
  { name: "count", selector: { number: { min: 1, max: 5, mode: "box" } } },
  { name: "categories", selector: { boolean: {} } },
];

const DEFAULT_COUNT = 1;

// The most payments the bridge gives at once: more than a pay period has.
const MOST = 500;

interface Answer {
  label: string;
  onTap: () => void;
}

@registerCard(
  "fibbers-questions",
  "Fibbers Questions",
  "Shops without a category, and accounts that may be your own. For an admin. Needs Fibbers Bridge.",
  { docs: "cards-finance-questions", preview: false },
)
export class FibbersQuestions extends FinanceCard<QuestionsConfig> {
  protected readonly grid = { rows: 5 };

  protected readonly waits = true;

  @state() private _busy = false;

  @state() private _problem = "";

  private _questions = new BridgeQuery(this, () => ["questions", {}]);

  // What the money list next to this card has, to know which shops it asks about.
  private _payments = new BridgeQuery(this, () =>
    this._besideList ? ["money_flow", { flow: "out", limit: MOST }] : null,
  );

  private get _besideList(): boolean {
    return this.config?.categories === false;
  }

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
      await bridgeWrite(hl, "answer_question", { question, yes });
    } catch (e) {
      this._problem = errorText(e);
    } finally {
      this._busy = false;
    }
  }

  protected content(): TemplateResult {
    const { value, available } = this._questions;
    const shown = this.withQuery(this._questions, ({ questions }) =>
      this._open(questions),
    );
    return value && available ? shown : this._titled(shown);
  }

  /** The insights card leads here and moves the focus to the heading, so there always is one. */
  private _titled(text: TemplateResult): TemplateResult {
    return html`${cardTitle(t(this.hass, "money.questions.title"), nothing, {
      focusable: true,
    })}
    ${text}`;
  }

  private _open(questions: Question[]): TemplateResult {
    const { value, error } = this._payments;
    if (this._besideList && !value && !error)
      return this._titled(this.loading());
    // When the payments can't be read every question is here, so none is lost.
    const open = this._besideList
      ? askedHere(questions, value?.transactions ?? [])
      : questions;
    return this._list(open.map((q) => this._asked(q)));
  }

  private _list(questions: (TemplateResult | null)[]): TemplateResult {
    const shown = questions.filter((q) => q != null).slice(0, this._count);
    if (!shown.length)
      return this._titled(
        this.empty(
          t(
            this.hass,
            `money.questions.${this._besideList ? "none_now" : "none"}`,
          ),
        ),
      );
    return html`<ul class="m-0 grid list-none grid-cols-1 gap-4 p-0">
        ${shown}
      </ul>
      ${
        this._problem
          ? html`<p class="m-0 text-small text-orange" role="alert">
              ${this._problem}
            </p>`
          : nothing
      }`;
  }

  /** One of the bridge's questions; null for a kind without words here. */
  private _asked(q: Question): TemplateResult | null {
    const hl = this.hass;
    const payments = {
      ...this._behind(q.name, q.total, q.count),
      params: { question: q.id },
    };
    const yesOrNo = (text: string): TemplateResult =>
      this._question(text, q, payments, [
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
        return yesOrNo(t(hl, "money.questions.own"));
      case "one_off":
        return yesOrNo(t(hl, "money.questions.one_off"));
      case "category":
        return this._what(q, payments);
      default:
        return null;
    }
  }

  private _what(q: Question, payments: DialogSpec): TemplateResult {
    const hl = this.hass;
    const shop = q.name;
    return this._question(t(hl, "money.questions.what"), q, payments, [
      {
        label: t(hl, "money.questions.pick"),
        onTap: () =>
          openFinanceDialog(this, "change-category", {
            ...payments,
            title: t(hl, "money.change.title", { shop }),
            params: { shop },
          }),
      },
    ]);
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
    { name, total }: Question,
    payments: DialogSpec,
    answers: Answer[],
  ): TemplateResult {
    return html`<li
      class="grid grid-cols-1 gap-1 border-t border-line pt-4 first:border-t-0 first:pt-0"
    >
      <h2
        class="m-0 text-heading font-bold leading-tight text-ink @[720px]:text-[20px]"
        tabindex="-1"
      >
        ${text}
      </h2>
      <button
        type="button"
        class="${cx(
          "flex min-h-[var(--fib-hit)] w-full items-center gap-3 border-0 bg-transparent p-0 text-left text-body text-ink",
          pressable({ hover: "bright" }),
        )}"
        @click=${() => openFinanceDialog(this, "payments", payments)}
      >
        <span class="min-w-0 flex-1 [overflow-wrap:anywhere]">${name}</span>
        <b class="shrink-0 tabular-nums">${euros(this.hass, total)}</b
        >${icon("open", { cls: "text-muted" })}
      </button>
      <div class="flex gap-2">
        ${answers.map((a) => actionButton(a.label, a.onTap, "min-h-12! flex-1"))}
      </div>
    </li>`;
  }
}
