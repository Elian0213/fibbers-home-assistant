/* ================================================================== *
 * flows — how a payment, or a move between two accounts, reads in the money
 * list and in the window with all payments of a pay period: its title, the
 * line under it, its label, and its amount with a sign and a colour.
 * ================================================================== */
import { t } from "@shared/i18n";

import type { FlowItem } from "../bank-api";
import { exactEuros, signedEuros } from "./format";
import { categoryName } from "./labels";

/** "Robin to Joint" or "To savings" for a move, else the shop. */
export function flowTitle(hl: unknown, item: FlowItem): string {
  if (item.savings)
    return t(
      hl,
      `money.flow_list.${item.savings === "in" ? "to" : "from"}_savings`,
    );
  if (item.flow === "moved" && item.from && item.to)
    return t(hl, "money.flow_list.from_to", { from: item.from, to: item.to });
  return item.title;
}

const METHODS = {
  card: "card",
  debit: "debit",
  request: "request",
  transfer: "bank_transfer",
};

/** What the bank says about it, else how it was paid; empty without either. */
export function flowDetail(hl: unknown, item: FlowItem): string {
  const pot = item.savings === "in" ? item.to : item.from;
  const count = item.count ?? 1;
  const said =
    item.detail ||
    (item.method ? t(hl, `money.flow_list.${METHODS[item.method]}`) : "");
  return [
    item.savings ? pot : "",
    said,
    count > 1 ? t(hl, "money.flow_list.times", { count }) : "",
  ]
    .filter(Boolean)
    .join(", ");
}

/** The label under a row; the icon of a category is the household's own. */
export interface FlowLabel {
  text: string;
  icon: string;
}

/** The category, which income it is, or what kind of move. */
export function flowLabel(hl: unknown, item: FlowItem): FlowLabel {
  if (item.savings)
    return {
      text: t(hl, "money.flow_list.savings"),
      icon: "solar:safe-square-bold-duotone",
    };
  if (item.flow === "moved")
    return {
      text: t(hl, "money.payments.kind.transfer"),
      icon: "solar:transfer-horizontal-bold-duotone",
    };
  if (item.flow === "in") {
    const key =
      item.kind === "reimbursement"
        ? "money.left.paid_back"
        : {
            salary: "money.flow_list.salary",
            allowance: "money.allowance.toeslag",
            extra: "money.flow_list.extra",
          }[item.income ?? "extra"];
    return { text: t(hl, key), icon: "solar:banknote-bold-duotone" };
  }
  return {
    text:
      categoryName(hl, item.category_label ?? "") ||
      t(hl, "money.payments.no_category"),
    icon: "",
  };
}

/** With cents and its sign; a move has none. */
export const flowAmount = (hl: unknown, item: FlowItem): string =>
  item.flow === "moved"
    ? exactEuros(hl, item.amount)
    : signedEuros(hl, item.amount, true);

/** Green for money in and back, red for out, blue for savings. */
export function flowTone(item: FlowItem): string {
  if (item.flow === "moved") return item.savings ? "text-blueink" : "text-ink";
  return item.amount < 0 ? "text-red" : "text-accent";
}

/** "Joint, 17:42"; only the time when the title has both accounts. */
export const flowWhere = (item: FlowItem): string =>
  [
    item.flow === "moved" && !item.savings && item.from && item.to
      ? ""
      : item.account,
    item.time,
  ]
    .filter(Boolean)
    .join(", ");
