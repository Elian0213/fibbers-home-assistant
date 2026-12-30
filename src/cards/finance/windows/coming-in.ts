/* What still comes in: the next payment of each salary and allowance, before payday and from then on. */
import { html, type TemplateResult } from "lit";

import { dayMark } from "@/foundation/mark";
import { registerElement } from "@core/register";
import { t } from "@shared/i18n";

import { readDayBudget, type DayBudget, type Income } from "../lib/day-budget";
import { DialogBody, openFinanceDialog } from "../lib/dialog-body";
import { fromToday, longDate, monthShort, signedEuros } from "../lib/format";
import { allowanceName, midSentence } from "../lib/labels";
import { actionButton, lead, row, rowSection, subLine } from "../lib/parts";
import { comingInSays } from "../lib/sentences";
import { incomeWindow } from "../lib/windows";
import { DAY_BUDGET } from "../lib/period-names";

const sum = (incomes: Income[]): number =>
  incomes.reduce((total, i) => total + i.amount, 0);

@registerElement("fibbers-finance-coming-in")
export class FibbersFinanceComingIn extends DialogBody {
  protected readonly defaultEntity = DAY_BUDGET;

  private get _budget(): DayBudget | null {
    const attrs = this.hass?.states[this.entityId()]?.attributes;
    return attrs ? readDayBudget(attrs) : null;
  }

  protected content(): TemplateResult {
    return this.withSensor(() => {
      const hl = this.hass;
      const m = this._budget;
      if (!m?.incomes.length) return this.empty(t(hl, "money.income.none"));
      const payday = m.calculation?.payday.date ?? m.nextIncome?.date;
      // While no payday is known there is nothing to divide them by.
      const before = payday ? m.incomes.filter((i) => i.date < payday) : [];
      const from = m.incomes.filter((i) => !before.includes(i));
      return html`${lead(comingInSays(hl, sum(before), sum(from), !!payday))}
      ${this._part(t(hl, "money.coming_in.before"), before, m)}
      ${this._part(
        payday
          ? t(hl, "money.coming_in.from", { date: longDate(hl, payday) })
          : "",
        from,
        m,
      )}`;
    });
  }

  private _part(
    title: string,
    incomes: Income[],
    m: DayBudget,
  ): TemplateResult | "" {
    if (!incomes.length) return "";
    return rowSection(
      title,
      title ? signedEuros(this.hass, sum(incomes), true) : "",
      incomes.map((i) => this._row(i, m.today.date)),
    );
  }

  private _row(i: Income, today: string): TemplateResult {
    const hl = this.hass;
    const name =
      i.kind === "salary"
        ? t(hl, "money.coming_in.salary")
        : allowanceName(hl, i.name);
    const when = i.late
      ? t(hl, "money.coming_in.late")
      : midSentence(fromToday(hl, i.date, today));
    return row(name, signedEuros(hl, i.amount, true), {
      lead: dayMark(
        String(Number(i.date.slice(8))),
        monthShort(hl, i.date.slice(0, 7)),
        i.late,
      ),
      sub: i.late ? subLine(when, "over", i.person) : `${i.person}, ${when}`,
      tone: "text-mint",
    });
  }

  /** What came in already. */
  protected footer(): TemplateResult | null {
    const m = this._budget;
    if (!m?.period) return null;
    return actionButton(
      t(this.hass, "money.came_in.window"),
      () =>
        openFinanceDialog(this, "income", incomeWindow(this.hass, m.period!)),
      "min-h-12! w-full",
    );
  }
}
