/* ================================================================== *
 * fibbers-accounts — "What is on each account?" A tile per bank account
 * with its balance, from the bridge's balance sensors; a tile opens the
 * account's payments. Then the savings, from the household savings sensor,
 * with how many savings accounts the bridge knows (savings_accounts); its
 * tile opens the money that went in and out.
 *
 *   type: custom:fibbers-accounts
 *   accounts:              # optional; else every balance sensor
 *     - { name: Joint, entity: sensor.examplebank_joint_balance }
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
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
import { euros } from "./finance/format";
import { cardTitle, TONE, type Tone } from "./finance/parts";
import { BridgeQuery } from "./finance/store";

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

// ISO 20022 cash account types, as the bank reports them.
const TYPES = new Set(["CACC", "SVGS", "CARD"]);

/** "JO" for Joint, "RS" for Robin Smith. */
const initials = (name: string): string =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();

/** A tile per account and the savings. */
@customElement("fibbers-accounts")
export class FibbersAccounts extends FinanceCard<AccountsConfig> {
  protected readonly grid = { rows: 3 };

  private _savingsAccounts = new BridgeQuery(this, () =>
    this.config && this._savings() ? ["savings_accounts", {}] : null,
  );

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

  /** The question, then the tiles. */
  protected content(): TemplateResult {
    const accounts = this._accounts();
    return this.withAccounts(
      accounts,
      () =>
        html`${cardTitle(t(this.hass, "money.accounts.title"))}
          <ul
            class="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2.5 p-0"
          >
            ${accounts.map((a) => html`<li>${this._account(a)}</li>`)}
            ${this._savingsTile()}
          </ul>`,
    );
  }

  private _tile(
    name: string,
    balance: number,
    sub: string,
    tone: Tone,
  ): TemplateResult {
    const hl = this.hass;
    return html`<span
        class="${cx(
          "grid size-9 place-items-center rounded-full text-[13px] font-bold",
          TONE[tone].soft,
        )}"
        aria-hidden="true"
        >${initials(name)}</span
      >
      <span class="block truncate text-[14px] text-ink2">${name}</span>
      <span
        class="${cx(
          "block text-[22px] font-bold tabular-nums",
          balance < 0 ? TONE.over.text : "text-ink",
        )}"
        >${euros(hl, balance)}</span
      >
      <span class="block text-[13px] text-ink2">${sub}</span>`;
  }

  private _account(a: AccountRef): TemplateResult {
    const hl = this.hass;
    const st = hl?.states[a.entity];
    const balance = numOr(st?.state, null);
    if (balance == null)
      return html`<div class="rounded-[14px] border border-line p-3.5">
        <span class="block text-[14px] text-ink2">${a.name}</span>
        <span class="block text-[14px] text-ink2"
          >${t(hl, "money.state.unknown")}</span
        >
      </div>`;
    const type = String(st?.attributes.account_type ?? "");
    const sub = t(
      hl,
      `money.accounts.type.${TYPES.has(type) ? type : "other"}`,
    );
    return this._button(this._tile(a.name, balance, sub, "plain"), () =>
      openFinanceDialog(this, "payments", {
        title: `${a.name}: ${euros(hl, balance)}`,
        subtitle: t(hl, "money.accounts.payments"),
        params: { accounts: [a.entity] },
      }),
    );
  }

  private _button(tile: TemplateResult, onTap: () => void): TemplateResult {
    return html`<button
      type="button"
      class="${cx(
        "grid w-full min-w-0 gap-1 rounded-[14px] border border-line bg-card2 p-3.5 text-left",
        pressable({ hover: "bright" }),
      )}"
      @click=${onTap}
    >
      ${tile}
    </button>`;
  }

  private _savingsTile(): TemplateResult | typeof nothing {
    const hl = this.hass;
    const id = this._savings();
    const balance = numOr(hl?.states[id]?.state, null);
    if (!id || balance == null) return nothing;
    const n = this._savingsAccounts.value?.accounts?.length;
    const name = t(hl, "money.accounts.savings");
    const sub = n ? t(hl, "money.accounts.savings_count", { count: n }) : "";
    return html`<li>
      ${this._button(this._tile(name, balance, sub, "savings"), () =>
        openFinanceDialog(this, "savings", {
          title: `${name}: ${euros(hl, balance)}`,
          subtitle: t(hl, "money.moves.title"),
          params: { entity: id },
        }),
      )}
    </li>`;
  }
}
