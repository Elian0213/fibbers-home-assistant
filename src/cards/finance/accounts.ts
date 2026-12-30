/* What is on each account: a tile per bank account, from the bridge's balance sensors,
 * that opens the account's payments. Then the savings, from the household savings
 * sensor, that open the money that went in and out.
 *
 *   type: custom:fibbers-accounts
 *   accounts:              # optional; else every balance sensor
 *     - { name: Joint, entity: sensor.examplebank_joint_balance } */
import { html, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@/foundation/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { numOr } from "./lib/attrs";
import {
  accountRefs,
  accountsProblem,
  type AccountRef,
} from "./lib/bank-sensors";
import { openFinanceDialog } from "./lib/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./lib/finance-card";
import { euros, exactEuros } from "./lib/format";
import { textWidth } from "./lib/measure";
import { TONE } from "./lib/parts";

interface AccountsConfig extends FinanceCardConfig {
  accounts?: AccountRef[];
  /** The savings sensor; false leaves the savings out. */
  savings?: string | false;
}

const SCHEMA = [
  { name: "accounts", selector: { object: {} } },
  { name: "savings", selector: { entity: { domain: "sensor" } } },
];

const SAVINGS = "sensor.household_savings";

// Of a small tile: the space between two, and its padding and border.
const TILE_GAP = 6;
const TILE_PADDING = 26;
const WIDE_PX = 720;

const PER_ROW = 4;

/** One amount of the card; without `onTap` there is nothing to open. */
interface Balance {
  savings?: boolean;
  name: string;
  text: string;
  tone: string;
  onTap?: () => void;
}

@registerCard(
  "fibbers-accounts",
  "Fibbers Accounts",
  "The balance of each bank account, and the savings. Tap one for its payments. Needs Fibbers Bridge.",
  { docs: "cards-finance-accounts", preview: false },
)
export class FibbersAccounts extends FinanceCard<AccountsConfig> {
  protected readonly grid = { rows: 2 };

  /** Each tile has a surface of its own; a state needs that of the card. */
  protected plain(): boolean {
    const states = this._accounts().map((a) => this.hass?.states[a.entity]);
    return (
      states.every(Boolean) && states.some((st) => st?.state !== "unknown")
    );
  }

  /** Whether every tile fits beside the others in one row. */
  @state() private _oneRow = true;

  // Another width can make room for one row, or take it.
  private _resized = new ResizeObserver(() =>
    requestAnimationFrame(() => this._fit()),
  );

  connectedCallback(): void {
    super.connectedCallback();
    this._resized.observe(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._resized.disconnect();
  }

  /** A name or an amount can be longer now. */
  protected updated(): void {
    this._fit();
  }

  // No name is ever cut off: when one doesn't fit there are two per row.
  private _fit(): void {
    if (!this.clientWidth) return;
    const tiles = [
      ...(this.shadowRoot?.querySelectorAll<HTMLElement>("[data-name]") ?? []),
    ];
    if (!tiles.length) return;
    const count = Math.min(PER_ROW, tiles.length);
    const room =
      (this.clientWidth - TILE_GAP * (count - 1)) / count - TILE_PADDING;
    const wide = this.clientWidth >= WIDE_PX;
    const fits = tiles.every(
      ({ dataset: { name = "", amount = "" } }) =>
        textWidth(this, name, 14, 400) <= room &&
        textWidth(this, amount, wide ? 24 : 18) <= room,
    );
    this._oneRow = fits && (wide || tiles.length <= PER_ROW);
  }

  private _tiles(balances: Balance[]): TemplateResult {
    const count = this._oneRow ? Math.min(PER_ROW, balances.length) : 2;
    return html`<ul
      class="m-0 grid list-none gap-1.5 p-0 @[720px]:gap-4"
      aria-label=${t(this.hass, "money.accounts.title")}
      style="grid-template-columns: repeat(${count}, minmax(0, 1fr))"
    >
      ${balances.map((b) => this._tile(b))}
    </ul>`;
  }

  private _tile(b: Balance): TemplateResult {
    const cls = cx(
      "block h-full min-h-[65px] w-full rounded-box border px-3 py-2.5 text-left @[720px]:min-h-[76px] @[720px]:px-4",
      b.savings ? "border-card2 bg-card2" : "border-line bg-card",
    );
    const inner = html`<span class="block"
      ><span
        class="block text-small leading-5 text-ink [overflow-wrap:anywhere]"
        >${b.name}</span
      >
      <span
        class="${cx(
          "block font-bold leading-tight tabular-nums",
          b.onTap
            ? "whitespace-nowrap text-[18px] @[720px]:font-number @[720px]:text-[26px] @[720px]:font-normal"
            : "text-small",
          b.savings ? "text-ink" : b.tone,
        )}"
        >${b.text}</span
      ></span
    >`;
    return html`<li class="min-w-0" data-name=${b.name} data-amount=${b.text}>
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

  protected watched(): string[] {
    return [...this._accounts().map((a) => a.entity), this._savings()].filter(
      Boolean,
    );
  }

  protected content(): TemplateResult {
    const accounts = this._accounts();
    return this.withAccounts(accounts, () =>
      this._tiles([...accounts.map((a) => this._account(a)), ...this._saved()]),
    );
  }

  private _account({ name, entity }: AccountRef): Balance {
    const hl = this.hass;
    const balance = numOr(hl?.states[entity]?.state, null);
    if (balance == null)
      return {
        name,
        text: t(hl, "money.state.unknown"),
        tone: "text-muted",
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
        savings: true,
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
}
