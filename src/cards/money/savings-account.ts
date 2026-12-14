/* ================================================================== *
 * fibbers-savings-account — is the savings account left alone? A ring counting
 * the days since the last withdrawal, monthly bars for money in (up) and out
 * (down), and "Van elke € 100 die erop kwam, ging € x er weer af".
 *
 * Reads one sensor (from the bank import): `last_withdrawal` (ISO date) and
 * `months: [{ month: "2026-07", in: 400, out: 100 }]`. The withdrawal
 * notification and the "moved back the same day doesn't count" rule live in
 * packages/finance.yaml, which only sets last_withdrawal for a real withdrawal.
 * ================================================================== */
import { html, nothing, svg, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { langOf, t } from "@shared/i18n";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { fmtEuro, type FinanceConfig, type FinanceModel } from "./model";
import { MoneyCard, heading } from "./money-card";

export interface SavingsAccountConfig extends FinanceConfig {
  account_entity?: string;
  /** The ring is full after this many days without a withdrawal (default 30). */
  target_days?: number;
  name?: string;
}

interface Month {
  month: string;
  in: number;
  out: number;
}

const SCHEMA = [
  { name: "account_entity", selector: { entity: { domain: "sensor" } } },
  { name: "target_days", selector: { number: { min: 7, max: 365 } } },
  { name: "name", selector: { text: {} } },
];

/** Days without a withdrawal and money in/out per month. */
@customElement("fibbers-savings-account")
export class FibbersSavingsAccount extends MoneyCard<SavingsAccountConfig> {
  static getStubConfig(): SavingsAccountConfig {
    return { type: "custom:fibbers-savings-account" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  protected body(m: FinanceModel): TemplateResult {
    const hl = this.hass;
    const st =
      this.hass?.states[this.config.account_entity || "sensor.spaarrekening"];
    const last = Date.parse(String(st?.attributes.last_withdrawal ?? ""));
    const days = Number.isNaN(last)
      ? null
      : Math.max(0, Math.floor((m.now.getTime() - last) / 86400e3));
    const target = this.config.target_days || 30;
    const frac = days == null ? 1 : Math.min(1, days / target);
    const months: Month[] = Array.isArray(st?.attributes.months)
      ? (st.attributes.months as Month[]).slice(-6)
      : [];
    const totIn = months.reduce((a, x) => a + Number(x.in || 0), 0);
    const totOut = months.reduce((a, x) => a + Number(x.out || 0), 0);
    const per100 = totIn > 0 ? Math.round((totOut / totIn) * 100) : null;
    const top = Math.max(1, ...months.flatMap((x) => [x.in, x.out]));
    const lang = langOf(hl);
    const r = 30;
    const c = 2 * Math.PI * r;
    return html`
      ${heading(
        "solar:safe-square-bold-duotone",
        this.config.name || t(hl, "finance.savings_account"),
      )}
      <div class="flex items-center gap-4">
        <div class="relative h-[76px] w-[76px] flex-none">
          <svg
            viewBox="0 0 76 76"
            class="h-full w-full -rotate-90"
            aria-hidden="true"
          >
            ${svg`<circle cx="38" cy="38" r=${r} fill="none" stroke="var(--color-track)" stroke-width="7"></circle>
              <circle cx="38" cy="38" r=${r} fill="none" stroke="var(--color-accent)" stroke-width="7"
                stroke-linecap="round" stroke-dasharray=${`${c * frac} ${c}`}></circle>`}
          </svg>
          <div
            class="absolute inset-0 flex flex-col items-center justify-center leading-none"
          >
            <b class="text-[20px] tabular-nums text-ink">${days ?? "—"}</b>
            <span class="mt-0.5 text-[10px] text-muted"
              >${t(hl, "finance.days")}</span
            >
          </div>
        </div>
        <div class="min-w-0 text-[13px] text-ink">
          ${
            days == null
              ? t(hl, "finance.no_withdrawal_known")
              : t(hl, "finance.days_without", { count: days })
          }
        </div>
      </div>
      ${
        months.length
          ? html`<div class="grid gap-1">
              <div class="flex h-28 items-stretch gap-2" role="list">
                ${months.map((x) => {
                  const label = new Date(
                    `${x.month}-01T12:00:00`,
                  ).toLocaleDateString(lang, { month: "short" });
                  return html`<div
                    class="flex flex-1 flex-col"
                    role="listitem"
                    aria-label=${t(hl, "finance.month_in_out", {
                      month: label,
                      in: fmtEuro(hl, x.in),
                      out: fmtEuro(hl, x.out),
                    })}
                  >
                    <div class="flex flex-1 items-end">
                      <div
                        class="w-full rounded-t-[4px] bg-green"
                        style="height:${(x.in / top) * 100}%"
                      ></div>
                    </div>
                    <div class="h-px bg-line"></div>
                    <div class="flex flex-1 items-start">
                      <div
                        class="w-full rounded-b-[4px] bg-red"
                        style="height:${(x.out / top) * 100}%"
                      ></div>
                    </div>
                  </div>`;
                })}
              </div>
              <div class="flex gap-2 text-center text-[10px] text-muted">
                ${months.map(
                  (x) =>
                    html`<span class="flex-1"
                      >${new Date(`${x.month}-01T12:00:00`)
                        .toLocaleDateString(lang, { month: "short" })
                        .replace(".", "")}</span
                    >`,
                )}
              </div>
            </div>`
          : nothing
      }
      ${
        per100 != null
          ? html`<p class="text-[13px] text-ink">
              ${t(hl, "finance.per_100", { amount: fmtEuro(hl, per100) })}
            </p>`
          : nothing
      }
    `;
  }
}
