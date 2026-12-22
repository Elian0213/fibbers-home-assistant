/* ================================================================== *
 * fibbers-accounts — what is on each account: a figure per bank account,
 * from the bridge's balance sensors, that opens the account's payments.
 * Then the savings, from the household savings sensor, that open the money
 * that went in and out.
 *
 *   type: custom:fibbers-accounts
 *   accounts:              # optional; else every balance sensor
 *     - { name: Joint, entity: sensor.examplebank_joint_balance }
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { numOr } from "./finance/attrs";
import {
  accountRefs,
  accountsProblem,
  type AccountRef,
} from "./finance/bank-sensors";
import { openFinanceDialog } from "./finance/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { euros, exactEuros } from "./finance/format";
import { icon } from "./finance/icons";
import { cardTitle, TONE } from "./finance/parts";

export interface AccountsConfig extends FinanceCardConfig {
  accounts?: AccountRef[];
  /** The savings sensor; false leaves the savings out. */
  savings?: string | false;
}

const SCHEMA = [
  { name: "accounts", selector: { object: {} } },
  { name: "savings", selector: { entity: { domain: "sensor" } } },
];

const SAVINGS = "sensor.household_savings";

// Beside each other on a wide card, at most four in a row.
const PER_ROW = 4;
const COLUMNS = [
  "@[720px]:grid-cols-1",
  "@[720px]:grid-cols-2",
  "@[720px]:grid-cols-3",
  "@[720px]:grid-cols-4",
];

/** One amount of the card; without `onTap` there is nothing to open. */
interface Balance {
  name: string;
  text: string;
  tone: string;
  onTap?: () => void;
}

/** A figure per account and the savings. */
@customElement("fibbers-accounts")
export class FibbersAccounts extends FinanceCard<AccountsConfig> {
  protected readonly grid = { rows: 3 };

  static getStubConfig(): AccountsConfig {
    return { type: "custom:fibbers-accounts" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** `accounts` must be a list of names and balance sensors. */
  protected configProblem(config: AccountsConfig): string | null {
    return accountsProblem(config.accounts);
  }

  private _accounts(): AccountRef[] {
    return accountRefs(this.hass, this.config.accounts);
  }

  private _savings(): string {
    return this.config.savings === false ? "" : this.config.savings || SAVINGS;
  }

  /** The balance sensors and the savings sensor. */
  protected watched(): string[] {
    return [...this._accounts().map((a) => a.entity), this._savings()].filter(
      Boolean,
    );
  }

  /** The figures, divided by lines. */
  protected content(): TemplateResult {
    const accounts = this._accounts();
    return this.withAccounts(accounts, () => {
      const balances = [
        ...accounts.map((a) => this._account(a)),
        ...this._saved(),
      ];
      return html`${cardTitle(t(this.hass, "money.accounts.title"))}
        <ul
          class="${cx(
            "m-0 grid list-none grid-cols-2 gap-x-6 p-0 @[720px]:gap-x-0",
            COLUMNS[Math.min(PER_ROW, balances.length) - 1],
          )}"
        >
          ${balances.map((b, i) => this._figure(b, i))}
        </ul>`;
    });
  }

  private _account({ name, entity }: AccountRef): Balance {
    const hl = this.hass;
    const balance = numOr(hl?.states[entity]?.state, null);
    if (balance == null)
      return {
        name,
        text: t(hl, "money.state.unknown"),
        tone: "text-ink2",
      };
    return {
      name,
      text: euros(hl, balance),
      tone: balance < 0 ? TONE.over.text : TONE.plain.text,
      onTap: () =>
        openFinanceDialog(this, "payments", {
          title: `${name}: ${exactEuros(hl, balance)}`,
          subtitle: t(hl, "money.accounts.payments"),
          params: { accounts: [entity] },
        }),
    };
  }

  // The savings, when there is a sensor for them.
  private _saved(): Balance[] {
    const hl = this.hass;
    const id = this._savings();
    const balance = numOr(hl?.states[id]?.state, null);
    if (!id || balance == null) return [];
    return [
      {
        name: t(hl, "money.accounts.savings"),
        text: euros(hl, balance),
        tone: TONE.savings.text,
        onTap: () =>
          openFinanceDialog(this, "savings", {
            title: t(hl, "money.moves.dialog_title", {
              amount: exactEuros(hl, balance),
            }),
            params: { entity: id },
          }),
      },
    ];
  }

  private _figure(b: Balance, i: number): TemplateResult {
    const first = i % PER_ROW === 0;
    const cls = cx(
      "flex w-full min-w-0 flex-col gap-1 border-0 bg-transparent px-0 py-3 text-left @[720px]:py-1",
      first ? "@[720px]:pr-6" : "@[720px]:px-6",
    );
    const inner = html`<span
        class="flex w-full items-center gap-2 text-[14px] text-ink2"
        ><span class="min-w-0 flex-1 truncate">${b.name}</span>${
          b.onTap ? icon("open") : ""
        }</span
      >
      <span
        class="${cx(
          "block",
          b.onTap
            ? "whitespace-nowrap text-[24px] font-bold leading-tight tabular-nums @[720px]:text-[32px]"
            : "text-[14px]",
          b.tone,
        )}"
        >${b.text}</span
      >`;
    return html`<li
      class="${cx(
        "min-w-0 border-line",
        i >= 2 && "border-t",
        i < PER_ROW && "@[720px]:border-t-0",
        !first && "@[720px]:border-l",
      )}"
    >
      ${
        b.onTap
          ? html`<button
              type="button"
              class="${cx(cls, pressable({ hover: "bright" }))}"
              @click=${b.onTap}
            >
              ${inner}
            </button>`
          : html`<div class="${cls}">${inner}</div>`
      }
    </li>`;
  }
}
