/* ================================================================== *
 * fibbers-transactions — "What was paid lately?" The newest payments of
 * the bank accounts, from the payments each balance sensor carries
 * (`recent_transactions`, the newest 25 per account), with chips for one
 * account, money in or transfers and a search box. An admin can tap a
 * payment to change its category; "Show all payments" opens the payments
 * dialog for the same accounts.
 *
 *   type: custom:fibbers-transactions
 *   accounts:              # optional; else every balance sensor
 *     - { name: Joint, entity: sensor.examplebank_joint_balance }
 *   limit: 8
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { segmented } from "@shared/ui";
import { cx } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { accountRefs, type AccountRef } from "./finance/bank-sensors";
import { openFinanceDialog } from "./finance/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { actionButton, cardTitle, paymentRow } from "./finance/parts";
import {
  byFilter,
  canChange,
  changeCategory,
  newestFirst,
  readTxItems,
  search,
  type PaymentFilter,
} from "./finance/payments";

export interface TransactionsConfig extends FinanceCardConfig {
  accounts?: AccountRef[];
  /** Payments shown (default 8); a sensor carries 25 per account at most. */
  limit?: number;
}

const SCHEMA = [
  { name: "accounts", selector: { object: {} } },
  { name: "limit", selector: { number: { min: 1, max: 25, mode: "box" } } },
];

// What one balance sensor carries; older configs may ask for more.
const MOST = 25;

/** A chip: every account, one account (by index), money in or transfers. */
type Chip = "all" | "in" | "transfers" | `account-${number}`;

/** The newest payments, with chips and a search box. */
@customElement("fibbers-transactions")
export class FibbersTransactions extends FinanceCard<TransactionsConfig> {
  protected readonly grid = { columns: 8, rows: 8 };

  @state() private _chip: Chip = "all";

  @state() private _query = "";

  static getStubConfig(): TransactionsConfig {
    return { type: "custom:fibbers-transactions" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** `accounts` a list, `limit` a positive number. */
  protected configProblem(config: TransactionsConfig): string | null {
    if (config.accounts != null && !Array.isArray(config.accounts))
      return "`accounts` must be a list of { name, entity }";
    const n = config.limit;
    if (n != null && !(Number.isInteger(n) && n >= 1))
      return "`limit` must be a positive whole number";
    return null;
  }

  private _accounts(): AccountRef[] {
    return accountRefs(this.hass, this.config.accounts);
  }

  /** The balance sensors: they carry the payments. */
  protected watched(): string[] {
    return this._accounts().map((a) => a.entity);
  }

  // The chip's accounts, and the kind filter it stands for.
  private _picked(accounts: AccountRef[]): {
    accounts: AccountRef[];
    filter: PaymentFilter;
  } {
    const chip = this._chip;
    if (chip.startsWith("account-")) {
      const one = accounts[Number(chip.slice(8))];
      if (one) return { accounts: [one], filter: "all" };
    }
    if (chip === "in" || chip === "transfers")
      return { accounts, filter: chip };
    return { accounts, filter: "all" };
  }

  /** The question, chips, search, the payments and the way to all of them. */
  protected content(): TemplateResult {
    const accounts = this._accounts();
    return this.withAccounts(accounts, () => {
      const hl = this.hass;
      const picked = this._picked(accounts);
      const all = newestFirst(
        picked.accounts.map((a) =>
          readTxItems(hl?.states[a.entity]?.attributes.recent_transactions),
        ),
      );
      const shown = search(byFilter(all, picked.filter), this._query).slice(
        0,
        Math.min(MOST, this.config.limit ?? 8),
      );
      const chips: { value: Chip; label: string }[] = [
        { value: "all", label: t(hl, "money.payments.filter.all") },
        ...(accounts.length > 1
          ? accounts.map((a, i) => ({
              value: `account-${i}` as Chip,
              label: a.name,
            }))
          : []),
        { value: "in", label: t(hl, "money.payments.filter.in") },
        { value: "transfers", label: t(hl, "money.payments.filter.transfers") },
      ];
      return html`${cardTitle(t(hl, "money.transactions.title"))}
        ${segmented<Chip>({
          options: chips,
          value: this._chip,
          onSelect: (c) => {
            this._chip = c;
          },
          label: t(hl, "money.payments.filter_label"),
        })}
        <label class="grid">
          <span class="sr-only">${t(hl, "money.transactions.search")}</span>
          <input
            type="search"
            class="${cx(
              "h-11 w-full min-w-0 rounded-[12px] border border-line bg-card2 px-3 text-[15px] text-ink",
              "placeholder:text-ink2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent",
            )}"
            placeholder=${t(hl, "money.transactions.search_hint")}
            .value=${this._query}
            @input=${(e: Event) => {
              this._query = (e.target as HTMLInputElement).value;
            }}
          />
        </label>
        ${
          shown.length
            ? html`<div>
                ${shown.map((tx) =>
                  paymentRow(hl, tx, {
                    dated: true,
                    onTap: canChange(hl, tx)
                      ? () =>
                          openFinanceDialog(
                            this,
                            "change-category",
                            changeCategory(hl, tx),
                          )
                      : undefined,
                  }),
                )}
              </div>`
            : html`<p class="m-0 text-[15px] text-ink2">
                ${t(hl, "money.transactions.none")}
              </p>`
        }
        <div>
          ${actionButton(t(hl, "money.transactions.all"), () =>
            openFinanceDialog(this, "payments", {
              title: t(hl, "money.transactions.all"),
              subtitle: picked.accounts.map((a) => a.name).join(", "),
              params: {
                accounts: picked.accounts.map((a) => a.entity),
                filter: picked.filter,
              },
            }),
          )}
        </div>`;
    });
  }
}
