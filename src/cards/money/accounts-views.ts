/* ================================================================== *
 * accounts-views — the presentational fragments of fibbers-accounts: balances
 * per bank, the savings-goal radio group and the latest transactions grouped
 * by day. Pure functions of their inputs.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";

import { t } from "@shared/i18n";
import { segmented } from "@shared/ui";
import { cx, pressable } from "@shared/variants";
import type { HomeAssistant } from "@/types/home-assistant";

import { txTone, type TransactionDay, type TxTone } from "./accounts-model";
import type {
  BankAccount,
  BankAccountsResult,
  BankTransaction,
} from "./bank-api";
import { dayHeading } from "./bank-format";
import {
  amountCls,
  bankNotice,
  fmtAmount,
  listGroup,
  listRow,
  signedEuro,
} from "./bank-views";
import { fmtEuro } from "./model";
import { catName } from "./money-card";

type Hl = HomeAssistant | undefined;

const subhead = (text: string): TemplateResult =>
  html`<h3 class="text-[12px] font-medium text-ink2">${text}</h3>`;

function balance(hl: Hl, a: BankAccount): TemplateResult | string {
  if (!a.linked || a.balance == null)
    return html`<span class="text-[12px] text-muted"
      >${t(hl, "finance.accounts.unlinked")}</span
    >`;
  return fmtAmount(hl, a.balance, 2);
}

/** Per bank: each account's name, masked number and balance. */
export function accountsList(hl: Hl, r: BankAccountsResult): TemplateResult {
  return html`${r.banks.map(
    (b) =>
      html`<section class="grid gap-1">
        ${subhead(b.bank)}
        ${listGroup(
          b.accounts.map((a) =>
            listRow(a.name, balance(hl, a), {
              sub: a.number,
              valueCls: amountCls(a.balance),
            }),
          ),
        )}
      </section>`,
  )}`;
}

/** The savings-goal account as native radios (arrow keys move and pick). */
export function goalRadios(
  hl: Hl,
  d: {
    choices: BankAccount[];
    selected: string;
    busy: boolean;
    onPick: (key: string) => void;
  },
): TemplateResult {
  return html`<fieldset class="grid gap-0.5" ?disabled=${d.busy}>
    <legend class="mb-1 text-[12px] font-medium text-ink2">
      ${t(hl, "finance.accounts.goal_account")}
    </legend>
    ${d.choices.map((a) => {
      const on = a.key === d.selected;
      return html`<label
        class="${cx(
          "flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-2 text-[13px] text-ink",
          on ? "bg-accentbg" : pressable(),
        )}"
      >
        <input
          type="radio"
          name="goal-account"
          class="h-5 w-5 flex-none [accent-color:var(--color-accent)]"
          .checked=${on}
          @change=${() => d.onPick(a.key)}
        />
        <span class="min-w-0 flex-1">
          <span class="block truncate">${a.name}</span>
          <span class="block text-[12px] text-muted"
            >${a.number}${
              a.linked ? "" : ` · ${t(hl, "finance.accounts.unlinked")}`
            }</span
          >
        </span>
      </label>`;
    })}
    <p class="mt-1 text-[12px] text-muted">
      ${t(hl, "finance.accounts.goal_hint")}
    </p>
  </fieldset>`;
}

const TONE: Record<TxTone, string> = {
  own: "text-muted",
  in: "text-accent",
  out: "text-ink",
};

/** Spending shows its category; salary, savings and own transfers their kind. */
function txLabel(hl: Hl, tx: BankTransaction): string {
  if (tx.kind === "spend" || tx.kind === "refund")
    return tx.category ? catName(hl, tx.category) : "";
  return t(hl, `finance.breakdown.kind.${tx.kind}`);
}

function txRow(hl: Hl, tx: BankTransaction): TemplateResult {
  const sub = [tx.time, txLabel(hl, tx), tx.account]
    .filter(Boolean)
    .join(" · ");
  return listRow(tx.name || tx.shop, signedEuro(hl, tx.amount, 2), {
    sub,
    valueCls: TONE[txTone(tx)],
  });
}

function dayGroup(hl: Hl, d: TransactionDay, today: string): TemplateResult {
  return html`<section class="grid">
    <div
      class="flex items-baseline gap-2 border-b border-line pb-1 pt-2 text-[12px] font-medium text-ink2"
    >
      <h4 class="flex-1">${dayHeading(hl, d.date, today)}</h4>
      ${
        d.total > 0
          ? html`<span class="tabular-nums text-muted"
              >${fmtEuro(hl, d.total, 2)}<span class="sr-only">
                ${t(hl, "finance.accounts.spent")}</span
              ></span
            >`
          : nothing
      }
    </div>
    ${listGroup(d.items.map((tx) => txRow(hl, tx)))}
  </section>`;
}

/** "Laatste transacties": the account filter, then the days. */
export function transactionsSection(
  hl: Hl,
  d: {
    filter: { value: string; label: string }[];
    account: string;
    onFilter: (key: string) => void;
    days: TransactionDay[] | null;
    notice: unknown;
    today: string;
  },
): TemplateResult {
  let body: unknown = d.notice;
  if (!body && d.days)
    body = d.days.length
      ? d.days.map((x) => dayGroup(hl, x, d.today))
      : bankNotice(t(hl, "finance.accounts.no_transactions"));
  return html`<section class="grid gap-2">
    ${subhead(t(hl, "finance.accounts.transactions"))}
    ${
      d.filter.length > 2
        ? segmented({
            options: d.filter,
            value: d.account,
            onSelect: d.onFilter,
            label: t(hl, "finance.accounts.filter"),
          })
        : nothing
    }
    ${body}
  </section>`;
}
