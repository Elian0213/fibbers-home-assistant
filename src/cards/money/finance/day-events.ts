/* ================================================================== *
 * day-events — what happens on a day of the coming week: income, bills
 * still to pay, the transfer to savings and a holiday.
 * ================================================================== */
import { groupBills, type BillRow } from "./bill-groups";
import {
  billsOn,
  type DayBudget,
  type Income,
  type PlanDay,
} from "./day-budget";

export type DayEvent =
  | { kind: "income"; income: Income }
  | { kind: "bill"; bill: BillRow }
  | { kind: "savings"; amount: number }
  | { kind: "holiday"; name: string };

/** What comes in on `day` first, then what goes out. */
export function dayEvents(m: DayBudget, day: PlanDay): DayEvent[] {
  const { saving } = m;
  const toPay = billsOn(m.bills, day.date).filter((b) => b.status !== "paid");
  const events: DayEvent[] = [
    ...m.incomes
      .filter((income) => income.date === day.date)
      .map((income) => ({ kind: "income" as const, income })),
    ...groupBills(toPay).map((bill) => ({ kind: "bill" as const, bill })),
  ];
  if (saving?.date === day.date && saving.amount > 0)
    events.push({ kind: "savings", amount: saving.amount });
  if (day.holiday) events.push({ kind: "holiday", name: day.holiday });
  return events;
}
