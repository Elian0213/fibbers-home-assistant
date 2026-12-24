/* ================================================================== *
 * fibbers-accounts — what is on each account: a figure per bank account,
 * from the bridge's balance sensors, that opens the account's payments.
 * Then the savings, from the household savings sensor, that open the money
 * that went in and out.
 *
 *   type: custom:fibbers-accounts
 *   variant: compact       # small tiles in one row, or two per row
 *   accounts:              # optional; else every balance sensor
 *     - { name: Joint, entity: sensor.examplebank_joint_balance }
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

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
import { choiceProblem } from "./finance/grid";
import { icon } from "./finance/icons";
import { textWidth } from "./finance/measure";
import { cardTitle, TONE } from "./finance/parts";

export interface AccountsConfig extends FinanceCardConfig {
  accounts?: AccountRef[];
  /** `compact`: small tiles beside each other, also on a phone. */
  variant?: "full" | "compact";
  /** The savings sensor; false leaves the savings out. */
  savings?: string | false;
}

const VARIANTS = ["full", "compact"] as const;

const SCHEMA = [
  {
    name: "variant",
    selector: { select: { options: VARIANTS, mode: "dropdown" } },
  },
  { name: "accounts", selector: { object: {} } },
  { name: "savings", selector: { entity: { domain: "sensor" } } },
];

const SAVINGS = "sensor.household_savings";

// Of a small tile: the space between two, and its padding and border.
const TILE_GAP = 6;
const TILE_PADDING = 28;
const WIDE_PX = 720;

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
  savings?: boolean;
  name: string;
  text: string;
  tone: string;
  onTap?: () => void;
}

/** A figure per account and the savings. */
@customElement("fibbers-accounts")
export class FibbersAccounts extends FinanceCard<AccountsConfig> {
  protected readonly grid = { rows: 3 };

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

  private get _compact(): boolean {
    return this.config?.variant === "compact";
  }

  // No name is ever cut off: when one doesn't fit there are two per row.
  private _fit(): void {
    if (!this._compact || !this.clientWidth) return;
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

  /** The tiles are the card: each has a surface of its own. */
  render(): TemplateResult {
    if (!this.config || !this._compact) return super.render();
    return html`<div class="h-full">${this.content()}</div>`;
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
      "block h-full min-h-[64px] w-full rounded-[16px] border px-3 py-2.5 text-left @[720px]:min-h-[76px] @[720px]:px-4",
      b.savings ? "border-bluebg bg-bluebg" : "border-line bg-card",
    );
    const inner = html`<span class="block"
      ><span
        class="block text-[14px] leading-5 text-ink [overflow-wrap:anywhere]"
        >${b.name}</span
      >
      <span
        class="${cx(
          "block font-bold leading-tight tabular-nums",
          b.onTap
            ? "whitespace-nowrap text-[18px] @[720px]:text-[24px]"
            : "text-[14px]",
          b.savings ? "text-blueink" : b.tone,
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
    return (
      accountsProblem(config.accounts) ??
      choiceProblem("variant", config.variant, VARIANTS)
    );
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
      if (this._compact) return this._tiles(balances);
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
