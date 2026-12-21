/* ================================================================== *
 * fibbers-transactions — the recent transactions of each bank account, as
 * a sortable table or a list per day. One tab per account (its balance in
 * the header), filter chips for the kind, a search box (shop, category,
 * amount) and a table/list switch.
 *
 * Data from fibbers-bridge: each account's balance sensor carries the
 * newest transactions in `recent_transactions`, shown at once. The
 * `fibbers_bridge/transactions` websocket command then fetches `limit` of
 * them (again when the sensor changes), and "Show older" pages further
 * back while the bridge says there is more. A bridge without the command
 * keeps the attribute's transactions; any other failure is retried on the
 * next sensor update. Templates in transactions-views.ts, the pure logic
 * in transactions-model.ts.
 * ================================================================== */
import { html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { hassChanged } from "@shared/hass-gate";
import { t } from "@shared/i18n";
import { cardShell } from "@shared/shells";
import { segmented } from "@shared/ui";
import { cx, pressable } from "@shared/variants";
import type { HomeAssistant, LovelaceCardEditor } from "@/types/home-assistant";

import { bankNotice } from "./bank-views";
import { fmtEuro, isoDay, type FinanceConfig } from "./model";
import { heading, MoneyCard } from "./money-card";
import {
  appendPage,
  byKind,
  readPage,
  readTransactions,
  search,
  sortTx,
  TX_COMMAND,
  type Tx,
  type TxFilter,
  type TxPage,
  type TxSortDir,
  type TxSortKey,
} from "./transactions-model";
import { filterChips, txList, txTable } from "./transactions-views";

export interface TxAccount {
  name: string;
  entity: string;
}

export interface TransactionsConfig extends FinanceConfig {
  title?: string;
  icon?: string;
  /** The account tabs, each a name and its balance sensor. */
  accounts?: TxAccount[];
  /** How many transactions to show per account (default 50). */
  limit?: number;
  /** Start as a table or as a list per day (default table). */
  default_view?: "table" | "list";
}

type View = "table" | "list";

const P = "money.transactions";

// The card picker's preview; a real dashboard names its own accounts.
const EXAMPLE_ACCOUNTS: TxAccount[] = [
  { name: "Joint", entity: "sensor.example_joint_account" },
  { name: "Person A", entity: "sensor.example_person_a_account" },
  { name: "Person B", entity: "sensor.example_person_b_account" },
];

const DEFAULT_LIMIT = 50;

const SCHEMA = [
  { name: "title", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  { name: "accounts", selector: { object: {} } },
  {
    name: "limit",
    selector: { number: { min: 5, max: 500, step: 5, mode: "box" } },
  },
  {
    name: "default_view",
    selector: {
      select: {
        options: [
          { value: "table", label: "Table" },
          { value: "list", label: "List" },
        ],
      },
    },
  },
];

/** What the websocket command gave for one account. */
interface Fetched {
  txs: Tx[];
  hasMore: boolean;
  loading: boolean;
  /** The bridge has no such command: stay on the attribute for good. */
  unsupported: boolean;
  /** The sensor's last_updated and the limit when fetched; either changing fetches again. */
  stamp: string;
  limit: number;
}

// HA answers an unregistered websocket command with this code.
const isUnknownCommand = (e: unknown): boolean =>
  !!e &&
  typeof e === "object" &&
  (e as { code?: unknown }).code === "unknown_command";

type Hl = HomeAssistant | undefined;

const canCall = (hl: Hl): hl is HomeAssistant =>
  typeof hl?.connection?.sendMessagePromise === "function";

/** Recent transactions per account, as a table or a list per day. */
@customElement("fibbers-transactions")
export class FibbersTransactions extends MoneyCard<TransactionsConfig> {
  @state() private _account = 0;

  @state() private _filter: TxFilter = "all";

  @state() private _query = "";

  @state() private _view?: View;

  @state() private _sortKey: TxSortKey = "date";

  @state() private _sortDir: TxSortDir = "desc";

  @state() private _fetched = new Map<string, Fetched>();

  static getStubConfig(): TransactionsConfig {
    return {
      type: "custom:fibbers-transactions",
      accounts: EXAMPLE_ACCOUNTS,
      limit: DEFAULT_LIMIT,
      default_view: "table",
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  private _accounts(): TxAccount[] {
    const list = this.config?.accounts;
    return Array.isArray(list)
      ? list.filter((a) => a && typeof a.entity === "string")
      : [];
  }

  private _limit(): number {
    const n = Number(this.config?.limit);
    return Number.isFinite(n) && n > 0 ? Math.min(500, n) : DEFAULT_LIMIT;
  }

  private _current(): TxAccount | undefined {
    const list = this._accounts();
    return list[Math.min(this._account, list.length - 1)];
  }

  /** Re-render for the account sensors (and own state), not every hass. */
  protected shouldUpdate(changed: PropertyValues): boolean {
    return hassChanged(
      changed,
      this.hass,
      this._accounts().map((a) => a.entity),
    );
  }

  // Fetch the current account once through the command (it knows whether
  // there is more); a new sensor state (new transactions) fetches again.
  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    const acc = this._current();
    const hl = this.hass;
    if (!acc || !canCall(hl)) return;
    const st = hl.states[acc.entity];
    if (!st) return;
    const have = this._fetched.get(acc.entity);
    if (have && (have.loading || have.unsupported)) return;
    if (have?.stamp === st.last_updated && have.limit === this._limit()) return;
    this._fetch(acc.entity, st.last_updated).catch(() => {});
  }

  private _set(entity: string, f: Fetched): void {
    const next = new Map(this._fetched);
    next.set(entity, f);
    this._fetched = next;
  }

  // The newest transactions; as many as are already loaded, so a sensor
  // update doesn't drop the pages "Show older" added.
  private async _fetch(entity: string, stamp: string): Promise<void> {
    const hl = this.hass;
    if (!canCall(hl)) return;
    const old = this._fetched.get(entity);
    const limit = this._limit();
    const base = {
      txs: old?.txs ?? [],
      hasMore: old?.hasMore ?? false,
      unsupported: false,
      stamp,
      limit,
    };
    this._set(entity, { ...base, loading: true });
    try {
      const page = readPage(
        await hl.connection.sendMessagePromise({
          type: TX_COMMAND,
          entity_id: entity,
          limit: Math.min(500, Math.max(limit, base.txs.length)),
        }),
      );
      this._set(entity, {
        ...base,
        txs: page.transactions,
        hasMore: page.hasMore,
        loading: false,
      });
    } catch (e) {
      this._set(entity, {
        ...base,
        loading: false,
        unsupported: isUnknownCommand(e),
      });
    }
  }

  private async _older(entity: string): Promise<void> {
    const hl = this.hass;
    const have = this._fetched.get(entity);
    if (!canCall(hl) || !have || have.loading || !have.txs.length) return;
    this._set(entity, { ...have, loading: true });
    let page: TxPage | null = null;
    try {
      page = readPage(
        await hl.connection.sendMessagePromise({
          type: TX_COMMAND,
          entity_id: entity,
          limit: this._limit(),
          before: have.txs[have.txs.length - 1].id,
        }),
      );
    } catch (_) {
      // Leave the button; a next click tries again.
    }
    // A fetch of the newest page may have replaced the list meanwhile.
    const now = this._fetched.get(entity);
    if (!now || now.stamp !== have.stamp) return;
    this._set(entity, {
      ...now,
      txs: page ? appendPage(now.txs, page.transactions) : now.txs,
      hasMore: page ? page.hasMore : now.hasMore,
      loading: false,
    });
  }

  /** The account's transactions: fetched ones, else the attribute's. */
  private _txs(acc: TxAccount): Tx[] {
    const st = this.hass?.states[acc.entity];
    const have = this._fetched.get(acc.entity);
    if (have?.txs.length) return have.txs;
    return readTransactions(st?.attributes.recent_transactions).slice(
      0,
      this._limit(),
    );
  }

  private _onSort = (key: TxSortKey): void => {
    if (this._sortKey === key)
      this._sortDir = this._sortDir === "asc" ? "desc" : "asc";
    else {
      this._sortKey = key;
      this._sortDir = "desc";
    }
  };

  private _search(): TemplateResult {
    const hl = this.hass;
    return html`<label class="grid min-w-[200px] flex-1">
      <span class="sr-only">${t(hl, `${P}.search`)}</span>
      <input
        type="search"
        class="${cx(
          "h-11 w-full min-w-0 rounded-[10px] border border-line bg-card2 px-3 text-[14px] text-ink",
          "placeholder:text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent",
        )}"
        placeholder=${t(hl, `${P}.search_placeholder`)}
        .value=${this._query}
        @input=${(e: Event) => {
          this._query = (e.target as HTMLInputElement).value;
        }}
      />
    </label>`;
  }

  private _body(acc: TxAccount): TemplateResult {
    const hl = this.hass;
    const st = hl?.states[acc.entity];
    if (!st) return bankNotice(t(hl, "money.missing", { entity: acc.entity }));
    const all = this._txs(acc);
    const have = this._fetched.get(acc.entity);
    if (!all.length)
      return bankNotice(
        have?.loading ? t(hl, "finance.bank.loading") : t(hl, `${P}.none`),
      );
    const view = this._view ?? this.config.default_view ?? "table";
    const found = search(byKind(all, this._filter), this._query);
    // The list groups by day, so it is always newest first.
    const shown =
      view === "table"
        ? sortTx(found, this._sortKey, this._sortDir)
        : sortTx(found, "date", "desc");
    const caption = t(hl, `${P}.caption`, { name: acc.name });
    let list: TemplateResult;
    if (!shown.length) list = bankNotice(t(hl, `${P}.no_match`));
    else if (view === "table")
      list = txTable(hl, shown, caption, {
        sortKey: this._sortKey,
        sortDir: this._sortDir,
        onSort: this._onSort,
      });
    else list = txList(hl, shown, isoDay(new Date()));
    return html`${list}
    ${
      have?.hasMore && all[all.length - 1].fromBridge
        ? html`<button
            type="button"
            class="${cx(
              "min-h-11 justify-self-start rounded-[10px] border border-line bg-transparent px-4",
              "text-[13px] font-medium text-ink2",
              "focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent",
              pressable(),
            )}"
            ?disabled=${have.loading}
            @click=${() => this._older(acc.entity)}
          >
            ${have.loading ? t(hl, "finance.bank.loading") : t(hl, `${P}.older`)}
          </button>`
        : nothing
    }`;
  }

  // MoneyCard's abstract hook; render() below reads the sensors itself.
  protected body(): TemplateResult {
    return html``;
  }

  render(): TemplateResult {
    if (!this.config) return html``;
    const hl = this.hass;
    const accounts = this._accounts();
    const acc = this._current();
    const icon = this.config.icon || "solar:card-bold-duotone";
    const title = this.config.title || t(hl, `${P}.title`);
    const balance = acc ? Number(hl?.states[acc.entity]?.state) : NaN;
    const view = this._view ?? this.config.default_view ?? "table";
    const inner = html`${heading(
        icon,
        title,
        Number.isFinite(balance)
          ? html`<span
              class="flex-none text-[15px] font-semibold tabular-nums text-ink"
              ><span class="sr-only">${t(hl, `${P}.balance`)} </span
              >${fmtEuro(hl, balance, 2)}</span
            >`
          : nothing,
      )}
      ${
        accounts.length > 1
          ? segmented<string>({
              options: accounts.map((a, i) => ({
                value: String(i),
                label: a.name,
              })),
              value: String(Math.min(this._account, accounts.length - 1)),
              onSelect: (v) => {
                this._account = Number(v);
              },
              label: t(hl, `${P}.accounts`),
              panel: "tx",
            })
          : nothing
      }
      <div
        id="tx"
        class="grid gap-3"
        role=${accounts.length > 1 ? "tabpanel" : nothing}
        aria-labelledby=${
          accounts.length > 1
            ? `tx-${Math.min(this._account, accounts.length - 1)}`
            : nothing
        }
      >
        ${filterChips(hl, this._filter, (f) => {
          this._filter = f;
        })}
        <div class="flex flex-wrap items-center gap-2">
          ${this._search()}
          <div class="w-[180px] flex-none">
            ${segmented<View>({
              options: [
                { value: "table", label: t(hl, `${P}.table`) },
                { value: "list", label: t(hl, `${P}.list`) },
              ],
              value: view,
              onSelect: (v) => {
                this._view = v;
              },
              label: t(hl, `${P}.view`),
            })}
          </div>
        </div>
        ${acc ? this._body(acc) : bankNotice(t(hl, `${P}.no_accounts`))}
      </div>`;
    return cardShell(inner, { pad: "lg", cls: "grid gap-3.5" });
  }
}
