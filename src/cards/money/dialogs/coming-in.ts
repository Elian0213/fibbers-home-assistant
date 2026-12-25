/* Every salary and allowance still to come, as on fibbers-income. A row opens what came
 * in this pay period. */
import type { TemplateResult } from "lit";

import { registerElement } from "@core/register";
import { t } from "@shared/i18n";

import { readDayBudget } from "../finance/day-budget";
import { DialogBody, openFinanceDialog } from "../finance/dialog-body";
import { incomeRows } from "../finance/income-rows";

@registerElement("fibbers-finance-coming-in")
export class FibbersFinanceComingIn extends DialogBody {
  protected readonly defaultEntity = "sensor.household_day_budget";

  /** Every income, the next one first. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const m = readDayBudget(st.attributes);
      return m?.incomes.length
        ? incomeRows(this.hass, m, (window) =>
            openFinanceDialog(this, "income", window),
          )
        : this.empty(t(this.hass, "money.income.none"));
    });
  }
}
