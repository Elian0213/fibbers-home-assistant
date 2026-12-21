/* ================================================================== *
 * transactions-views — the templates of fibbers-transactions: the filter
 * chips, the sortable table (thead / tbody / tfoot in a sideways-scrolling
 * box) and the list grouped by day. Pure functions of their inputs; the
 * element owns the state.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";

import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { HomeAssistant } from "@/types/home-assistant";

import { dayHeading, shortDate } from "./bank-format";
import { listGroup, scrollRegion, signedEuro } from "./bank-views";
import {
  groupByDay,
  net,
  type Tx,
  type TxFilter,
  type TxKind,
  type TxSortDir,
  type TxSortKey,
} from "./transactions-model";

type Hl = HomeAssistant | undefined;

const P = "money.transactions";

const PILL: Record<TxKind, string> = {
  expense: "bg-card2 text-ink2",
  income: "bg-accentbg text-accenttx",
  transfer: "bg-bluebg text-blueink",
};

const amountTone = (tx: Tx): string =>
  tx.kind === "income" ? "text-accent" : "text-ink";

/** "Expense" / "Income" / "Transfer" as a small pill. */
const pill = (hl: Hl, kind: TxKind): TemplateResult =>
  html`<span
    class="${cx(
      "inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium",
      PILL[kind],
    )}"
    >${t(hl, `${P}.kind.${kind}`)}</span
  >`;

/** The second line of a row: the counterparty, "→ Joint", pending. */
function subline(hl: Hl, tx: Tx): string {
  const parts: string[] = [];
  if (tx.kind === "transfer" && tx.transferAccount)
    parts.push(
      tx.amount < 0 ? `→ ${tx.transferAccount}` : `← ${tx.transferAccount}`,
    );
  else if (
    tx.counterparty &&
    !tx.description.toLowerCase().startsWith(tx.counterparty.toLowerCase())
  )
    parts.push(tx.counterparty);
  if (tx.pending) parts.push(t(hl, `${P}.pending`));
  return parts.join(" · ");
}

/** All / Expenses / Income / Transfers as pressed-state buttons. */
export function filterChips(
  hl: Hl,
  value: TxFilter,
  onSelect: (f: TxFilter) => void,
): TemplateResult {
  const options: TxFilter[] = ["all", "expense", "income", "transfer"];
  return html`<div
    class="flex flex-wrap gap-1.5"
    role="group"
    aria-label=${t(hl, `${P}.filter`)}
  >
    ${options.map((f) => {
      const on = f === value;
      return html`<button
        type="button"
        class="${cx(
          "h-11 rounded-full border px-3.5 text-[13px] font-medium transition-colors",
          "focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent",
          on
            ? "border-accentline bg-accentbg text-accenttx"
            : cx("border-line bg-transparent text-ink2", pressable()),
        )}"
        aria-pressed=${String(on)}
        @click=${() => onSelect(f)}
      >
        ${t(hl, `${P}.filters.${f}`)}
      </button>`;
    })}
  </div>`;
}

/** Options for {@link txTable}. */
export interface TableOpts {
  sortKey: TxSortKey;
  sortDir: TxSortDir;
  onSort: (key: TxSortKey) => void;
}

/** A column header that sorts: a real button, with `aria-sort` on the th. */
function sortHeader(
  hl: Hl,
  key: TxSortKey,
  o: TableOpts,
  cls: string,
): TemplateResult {
  const on = o.sortKey === key;
  let sort = "none";
  if (on) sort = o.sortDir === "asc" ? "ascending" : "descending";
  const arrow = o.sortDir === "asc" ? "↑" : "↓";
  return html`<th scope="col" class=${cls} aria-sort=${sort}>
    <button
      type="button"
      class="${cx(
        "inline-flex min-h-11 items-center gap-1 rounded-[6px] border-0 bg-transparent px-1",
        "text-[12px] font-medium text-ink2",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent",
        pressable({ hover: "text" }),
      )}"
      @click=${() => o.onSort(key)}
    >
      ${t(hl, `${P}.col.${key}`)}
      <span aria-hidden="true" class=${on ? "text-ink" : "text-transparent"}
        >${arrow}</span
      >
    </button>
  </th>`;
}

/** The transactions as a real table: sortable date and amount, a footer with the count and net. */
export function txTable(
  hl: Hl,
  txs: Tx[],
  caption: string,
  o: TableOpts,
): TemplateResult {
  const th = "px-2 py-1 text-left text-[12px] font-medium text-ink2";
  const td = "px-2 py-2 align-top";
  const total = net(txs);
  return scrollRegion(
    caption,
    // aria-label, not an sr-only caption: an absolutely positioned caption
    // escapes the scroll box and widens the page.
    html`<table
      class="w-full min-w-[560px] border-collapse text-[13px] tabular-nums"
      aria-label=${caption}
    >
      <thead>
        <tr class="border-b border-line">
          ${sortHeader(hl, "date", o, "w-[72px] px-1 text-left")}
          <th scope="col" class=${th}>${t(hl, `${P}.col.description`)}</th>
          <th scope="col" class=${th}>${t(hl, `${P}.col.category`)}</th>
          <th scope="col" class=${th}>${t(hl, `${P}.col.type`)}</th>
          ${sortHeader(hl, "amount", o, "px-1 text-right")}
        </tr>
      </thead>
      <tbody>
        ${txs.map((tx) => {
          const sub = subline(hl, tx);
          return html`<tr
            class="${cx("border-b border-line", tx.pending ? "opacity-70" : "")}"
          >
            <td class="${cx(td, "whitespace-nowrap text-ink2")}">
              ${shortDate(hl, tx.date)}
            </td>
            <td class="${cx(td, "max-w-[240px]")}">
              <div class="truncate text-ink">${tx.description}</div>
              ${
                sub
                  ? html`<div class="truncate text-[12px] text-muted">
                      ${sub}
                    </div>`
                  : nothing
              }
            </td>
            <td class="${cx(td, "whitespace-nowrap text-ink2")}">
              ${tx.category || "–"}
            </td>
            <td class=${td}>${pill(hl, tx.kind)}</td>
            <td
              class="${cx(td, "whitespace-nowrap text-right", amountTone(tx))}"
            >
              ${signedEuro(hl, tx.amount, 2)}
            </td>
          </tr>`;
        })}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="4" class="px-2 py-2 text-[12px] text-ink2">
            ${t(hl, `${P}.count`, { count: txs.length })}
          </td>
          <td
            class="px-2 py-2 text-right font-semibold whitespace-nowrap text-ink"
          >
            <span class="mr-2 font-normal text-ink2">${t(hl, `${P}.net`)}</span>
            ${signedEuro(hl, total, 2)}
          </td>
        </tr>
      </tfoot>
    </table>`,
  );
}

/** The transactions per day, each day with what was spent. */
export function txList(hl: Hl, txs: Tx[], today: string): TemplateResult {
  return html`<div class="grid gap-3">
    ${groupByDay(txs).map(
      (d) =>
        html`<section
          class="grid gap-0.5"
          aria-label=${dayHeading(hl, d.date, today)}
        >
          <div
            class="flex items-baseline justify-between gap-3 text-[12px] text-ink2"
          >
            <h3 class="m-0 text-[12px] font-semibold text-ink2">
              ${dayHeading(hl, d.date, today)}
            </h3>
            ${
              d.spent > 0
                ? html`<span class="tabular-nums"
                    >${t(hl, `${P}.day_spent`, {
                      amount: signedEuro(hl, -d.spent, 2),
                    })}</span
                  >`
                : nothing
            }
          </div>
          ${listGroup(
            d.txs.map((tx) => {
              const sub = [tx.category, subline(hl, tx)]
                .filter(Boolean)
                .join(" · ");
              return html`<div
                class="${cx(
                  "flex min-h-11 items-center gap-3 py-2 text-[13px]",
                  tx.pending ? "opacity-70" : "",
                )}"
              >
                <div class="min-w-0 flex-1">
                  <div class="truncate text-ink">${tx.description}</div>
                  ${
                    sub
                      ? html`<div class="truncate text-[12px] text-muted">
                          ${sub}
                        </div>`
                      : nothing
                  }
                </div>
                ${tx.kind === "transfer" ? pill(hl, tx.kind) : nothing}
                <div
                  class="${cx(
                    "flex-none text-right tabular-nums",
                    amountTone(tx),
                  )}"
                >
                  ${signedEuro(hl, tx.amount, 2)}
                </div>
              </div>`;
            }),
          )}
        </section>`,
    )}
  </div>`;
}
