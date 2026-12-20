/* ================================================================== *
 * wallet-views — the presentational fragments of fibbers-wallet: today's
 * hero, the list of week / budget / payday rows with the accounts link, and
 * the Mon–Sun bars against the daily budget. Pure functions of their inputs.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";

import { langOf, t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { HomeAssistant } from "@/types/home-assistant";
import "@shared/icon";

import type { BankPeriodInfo, WalletToday, WalletWeek } from "./bank-api";
import { dayLabel, daysBetween, parseDay } from "./bank-format";
import { amountCls, listGroup, listRow, thinBar } from "./bank-views";
import { fmtEuro } from "./model";
import { barTop, spentFraction, type DayBar } from "./wallet-math";

type Hl = HomeAssistant | undefined;

/** "Vandaag nog te besteden": the one big number, a thin bar and what was spent. */
export function walletHero(hl: Hl, w: WalletToday): TemplateResult {
  const label = t(hl, "finance.wallet.today");
  return html`<div class="grid gap-2">
    <div class="text-[13px] text-ink2">${label}</div>
    <div
      class="${cx(
        "text-[34px] font-semibold leading-none tabular-nums text-ink",
        amountCls(w.wallet),
      )}"
    >
      ${fmtEuro(hl, w.wallet)}
    </div>
    ${thinBar(spentFraction(w.spent_today, w.daily_budget), label, {
      negative: w.wallet < 0,
    })}
    <div class="text-[12px] tabular-nums text-muted">
      ${t(hl, "finance.wallet.spent_of", {
        spent: fmtEuro(hl, w.spent_today),
        budget: fmtEuro(hl, w.daily_budget),
      })}
    </div>
  </div>`;
}

/** "ma 25 jan · 5 dagen", or "· laat" while the salary hasn't come in. */
function paydayText(hl: Hl, p: BankPeriodInfo, today: string): string {
  const when = p.late
    ? t(hl, "finance.wallet.late")
    : t(hl, "finance.wallet.in_days", {
        count: Math.max(0, daysBetween(today, p.next_payday)),
      });
  return `${dayLabel(hl, p.next_payday)} · ${when}`;
}

/** A row that is a real link (to the accounts page), 44px high. */
function linkRow(
  label: string,
  href: string,
  onNavigate: (e: Event) => void,
): TemplateResult {
  return html`<a
    href=${href}
    class="${cx(
      "flex min-h-11 items-center gap-3 py-2 text-[13px] font-medium text-ink no-underline",
      "rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent",
      pressable({ hover: "none" }),
    )}"
    @click=${onNavigate}
  >
    <span class="flex-1">${label}</span>
    <fib-icon
      class="h-4 w-4 flex-none text-muted [--mdc-icon-size:16px]"
      icon="solar:alt-arrow-right-bold-duotone"
      aria-hidden="true"
    ></fib-icon>
  </a>`;
}

/** The list group under the hero. */
export function walletRows(
  hl: Hl,
  d: {
    today: WalletToday;
    week: WalletWeek | null;
    period: BankPeriodInfo;
    bridgeToday: string;
    accountsPath?: string;
    onNavigate: (e: Event) => void;
  },
): TemplateResult {
  const { week } = d;
  return listGroup([
    week
      ? listRow(t(hl, "finance.wallet.week"), fmtEuro(hl, week.wallet), {
          sub: t(hl, "finance.wallet.of_week_budget", {
            budget: fmtEuro(hl, week.week_budget),
          }),
          valueCls: amountCls(week.wallet),
        })
      : nothing,
    listRow(
      t(hl, "finance.wallet.tomorrow"),
      fmtEuro(hl, d.today.daily_budget_tomorrow),
      { valueCls: amountCls(d.today.daily_budget_tomorrow) },
    ),
    week?.next_week_budget != null
      ? listRow(
          t(hl, "finance.wallet.next_week"),
          fmtEuro(hl, week.next_week_budget),
          { valueCls: amountCls(week.next_week_budget) },
        )
      : nothing,
    listRow(
      t(hl, "finance.wallet.payday"),
      paydayText(hl, d.period, d.bridgeToday),
    ),
    d.accountsPath
      ? linkRow(t(hl, "finance.wallet.accounts"), d.accountsPath, d.onNavigate)
      : nothing,
  ]);
}

const weekday = (lang: string, iso: string, style: "short" | "long"): string =>
  parseDay(iso).toLocaleDateString(lang, { weekday: style }).replace(".", "");

// A bar's accessible name: "maandag: € 20", plus why it is muted or empty.
function barLabel(hl: Hl, b: DayBar): string {
  const day = weekday(langOf(hl), b.date, "long");
  if (b.future) return `${day}: –`;
  const name = `${day}: ${fmtEuro(hl, b.total)}`;
  return b.outside ? `${name}, ${t(hl, "finance.wallet.outside_short")}` : name;
}

/** This week's spending per day (Mon–Sun) against a dashed daily-budget line. */
export function weekChart(
  hl: Hl,
  bars: DayBar[],
  dailyBudget: number,
): TemplateResult {
  const lang = langOf(hl);
  const top = barTop(bars, dailyBudget);
  const line = dailyBudget > 0 ? (dailyBudget / top) * 100 : null;
  const anyOutside = bars.some((b) => b.outside && !b.future);
  return html`<div class="grid gap-1.5">
    <div class="flex items-baseline justify-between gap-2 text-[12px]">
      <span class="font-medium text-ink2"
        >${t(hl, "finance.wallet.chart")}</span
      >
      ${
        line != null
          ? html`<span
              class="flex items-center gap-1.5 tabular-nums text-muted"
            >
              <span
                class="w-4 border-t border-dashed border-muted"
                aria-hidden="true"
              ></span>
              ${t(hl, "finance.wallet.budget_line", {
                budget: fmtEuro(hl, dailyBudget),
              })}
            </span>`
          : nothing
      }
    </div>
    <div
      class="relative flex h-20 items-end gap-1.5"
      role="list"
      aria-label=${t(hl, "finance.wallet.chart")}
    >
      ${
        line != null
          ? html`<span
              class="pointer-events-none absolute inset-x-0 z-[1] border-t border-dashed border-muted"
              style="bottom:${line}%"
              aria-hidden="true"
            ></span>`
          : nothing
      }
      ${bars.map(
        (b) =>
          html`<div
            class="flex h-full flex-1 flex-col justify-end"
            role="listitem"
            aria-label=${barLabel(hl, b)}
          >
            ${
              !b.future && b.total > 0
                ? html`<div
                    class="${cx(
                      "min-h-[2px] rounded-t-[3px]",
                      b.outside ? "bg-muted" : "bg-accent",
                    )}"
                    style="height:${(b.total / top) * 100}%"
                  ></div>`
                : nothing
            }
          </div>`,
      )}
    </div>
    <div class="flex gap-1.5 text-center text-[11px]" aria-hidden="true">
      ${bars.map(
        (b) =>
          html`<span
            class="${cx(
              "flex-1",
              b.today ? "font-semibold text-ink" : "text-muted",
            )}"
            >${weekday(lang, b.date, "short")}</span
          >`,
      )}
    </div>
    ${
      anyOutside
        ? html`<div class="text-[12px] text-muted">
            ${t(hl, "finance.wallet.outside")}
          </div>`
        : nothing
    }
  </div>`;
}
