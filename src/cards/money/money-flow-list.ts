/* ================================================================== *
 * fibbers-money-flow-list — the payments since payday: what came in, went
 * out or was moved between accounts. With `flow: all` three totals that
 * choose the list below them, else one list with its total. A tap on a row
 * opens it in place. The bridge searches, adds up and pairs the two sides of
 * a move; a shop it has no category for can get one right here.
 *
 *   type: custom:fibbers-money-flow-list
 *   flow: all              # or in, out, moved
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import {
  isUnknownCommand,
  type Flow,
  type FlowItem,
  type MoneyFlowRequest,
} from "./bank-api";
import { bankSensors } from "./finance/bank-sensors";
import { openFinanceDialog } from "./finance/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { FlowPages } from "./finance/flow-pages";
import {
  flowAmount,
  flowDetail,
  flowLabel,
  flowTitle,
  flowTone,
  flowWhere,
} from "./finance/flows";
import { date, day, euros, monthShort, signedEuros } from "./finance/format";
import { choiceProblem } from "./finance/grid";
import { icon } from "./finance/icons";
import {
  actionButton,
  bigHeading,
  iconSearch,
  sectionNote,
} from "./finance/parts";
import { canChange, changeCategory } from "./finance/payments";
import { TYPING_MS } from "./finance/preview";
import { BridgeQuery } from "./finance/store";

export interface MoneyFlowListConfig extends FinanceCardConfig {
  /** One flow, or all three behind buttons (default). */
  flow?: MoneyFlowRequest["flow"];
}

const FLOWS: readonly Flow[] = ["in", "out", "moved"];
const CHOICES = ["all", ...FLOWS] as const;

const SCHEMA = [
  {
    name: "flow",
    selector: { select: { options: CHOICES, mode: "dropdown" } },
  },
];

/** Rows at first, and each "Show more" adds. */
const FIRST = 15;
const NEXT = 25;

const TOTAL: Record<Flow, { text: string; fill: string; line: string }> = {
  in: { text: "text-accent", fill: "bg-accentbg", line: "border-accent" },
  out: { text: "text-red", fill: "bg-redbg", line: "border-red" },
  moved: { text: "text-ink", fill: "bg-card2", line: "border-ink2" },
};

/** The payments of this pay period, one flow at a time. */
@customElement("fibbers-money-flow-list")
export class FibbersMoneyFlowList extends FinanceCard<MoneyFlowListConfig> {
  protected readonly grid = { rows: 10 };

  protected readonly waits = true;

  @state() private _picked: Flow = "out";

  /** The row that is open, by its id. */
  @state() private _open = "";

  @state() private _text = "";

  // What the bridge looks for; it follows the typing after a pause.
  @state() private _search = "";

  private _timer?: ReturnType<typeof setTimeout>;

  private _pages = new FlowPages(
    this,
    () =>
      this.config
        ? {
            flow: this._flow,
            ...(this._search ? { search: this._search } : {}),
          }
        : null,
    FIRST,
    NEXT,
  );

  private _categories = new BridgeQuery(this, () => ["categories", {}]);

  static getStubConfig(): MoneyFlowListConfig {
    return { type: "custom:fibbers-money-flow-list", flow: "all" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** `flow` is one of the four. */
  protected configProblem(config: MoneyFlowListConfig): string | null {
    return choiceProblem("flow", config.flow, CHOICES);
  }

  /** None: the card follows its queries. */
  protected watched(): string[] {
    return [];
  }

  /** A search that was typed isn't asked any more. */
  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this._timer);
  }

  private get _all(): boolean {
    return (this.config.flow ?? "all") === "all";
  }

  private get _flow(): Flow {
    const { flow } = this.config;
    return !flow || flow === "all" ? this._picked : flow;
  }

  private _look(text: string): void {
    this._text = text;
    clearTimeout(this._timer);
    this._timer = setTimeout(() => {
      this._search = text.trim();
      this._open = "";
    }, TYPING_MS);
  }

  /** The totals, the search and the list; or why there is nothing. */
  protected content(): TemplateResult {
    const hl = this.hass;
    const { value, error, rows } = this._pages;
    if (hl && !this._categories.available)
      return this.error(t(hl, "money.state.no_bridge"), () =>
        this.requestUpdate(),
      );
    if (error && !rows) {
      const old = isUnknownCommand(error);
      return this.error(
        old ? t(hl, "money.state.old_bridge") : error.message,
        () => this._pages.retry(),
      );
    }
    if (!value) return this.loading();
    return html`${this._heading(value.since, value.totals)}
    ${this._all || this._flow === "out" ? iconSearch(hl, this._text, (text) => this._look(text)) : ""}
    ${this._list(rows)}`;
  }

  // ---- the heading --------------------------------------------------------

  private _total(flow: Flow, amount: number): string {
    return flow === "moved"
      ? euros(this.hass, amount)
      : signedEuros(this.hass, amount);
  }

  private _heading(
    since: string,
    totals: Record<Flow, number>,
  ): TemplateResult {
    const hl = this.hass;
    const from = { date: date(hl, since) };
    if (this._all)
      return html`${bigHeading(t(hl, "money.flow_list.since_title", from))}
        <div
          class="grid grid-cols-3 gap-1.5 @[370px]:gap-2"
          role="group"
          aria-label=${t(hl, "money.payments.filter_label")}
        >
          ${FLOWS.map((flow) => this._choice(flow, totals[flow]))}
        </div>`;
    const flow = this._flow;
    return html`<div class="flex items-baseline justify-between gap-3">
      <h2 class="m-0 min-w-0 text-[18px] font-bold leading-tight text-ink">
        ${t(hl, `money.flow_list.title_${flow}`)}
        <span class="whitespace-nowrap text-[14px] font-normal text-ink2"
          >${t(hl, "money.flow_list.since", from)}</span
        >
      </h2>
      <span
        class="${cx(
          "whitespace-nowrap text-[24px] font-bold leading-tight tabular-nums @[450px]:text-[28px]",
          TOTAL[flow].text,
        )}"
        >${this._total(flow, totals[flow])}</span
      >
    </div>`;
  }

  private _choice(flow: Flow, amount: number): TemplateResult {
    const { text, fill, line } = TOTAL[flow];
    const shown = flow === this._flow;
    return html`<button
      type="button"
      aria-pressed=${shown ? "true" : "false"}
      class="${cx(
        "min-h-[68px] min-w-0 rounded-[16px] border-2 px-2 py-2 text-left @[370px]:min-h-[76px] @[370px]:px-3",
        fill,
        shown ? line : "border-transparent",
        pressable({ hover: "bright" }),
      )}"
      @click=${() => {
        this._picked = flow;
        this._open = "";
      }}
    >
      <span class="block text-[14px] leading-5 text-ink @[370px]:text-[15px]"
        >${t(this.hass, `money.flow_list.${flow}`)}</span
      >
      <span
        class="${cx(
          "block whitespace-nowrap text-[15px] font-bold leading-snug tabular-nums @[370px]:text-[19px]",
          text,
        )}"
        >${this._total(flow, amount)}</span
      >
    </button>`;
  }

  // ---- the rows -----------------------------------------------------------

  private _list(rows: FlowItem[] | null): TemplateResult {
    const hl = this.hass;
    if (!rows)
      return html`<div role="status" aria-busy="true">
        ${sectionNote(t(hl, "money.state.loading"))}
      </div>`;
    const none = this._search ? "none" : "empty";
    return html`${
      rows.length
        ? html`<ul class="m-0 grid list-none grid-cols-1 p-0">
            ${rows.map((item) => this._row(item))}
          </ul>`
        : html`<div role="status">
            ${sectionNote(t(hl, `money.flow_list.${none}`))}
          </div>`
    }${this._further()}`;
  }

  /** The next page, or at the end of the period what was before it. */
  private _further(): TemplateResult | typeof nothing {
    const hl = this.hass;
    const cls = "min-h-12! w-full";
    if (this._pages.more)
      return actionButton(
        t(hl, "money.flow_list.more"),
        () => this._pages.loadMore(),
        cls,
      );
    const accounts = bankSensors(hl, "balance");
    if (this._flow !== "out" || !accounts.length) return nothing;
    return actionButton(
      t(hl, "money.flow_list.older"),
      () =>
        openFinanceDialog(this, "payments", {
          title: t(hl, "money.categories.payments"),
          params: { accounts },
        }),
      cls,
    );
  }

  private _row(item: FlowItem): TemplateResult {
    const hl = this.hass;
    const open = item.id === this._open;
    const detail = flowDetail(hl, item);
    const [, month, dayOf] = item.date.split("-");
    return html`<li class="border-t border-line" data-id=${item.id}>
      <button
        type="button"
        aria-expanded=${open ? "true" : "false"}
        class="${cx(
          "grid w-full grid-cols-[48px_minmax(0,1fr)_auto] items-start gap-x-3 border-0 bg-transparent p-0 pt-3 text-left text-ink",
          pressable({ hover: "none" }),
        )}"
        @click=${() => {
          this._open = open ? "" : item.id;
        }}
      >
        <span
          class="row-span-2 flex h-[52px] w-12 flex-col items-center justify-center rounded-[14px] bg-card2"
        >
          <span class="text-[19px] font-bold leading-[22px] tabular-nums"
            >${Number(dayOf)}</span
          >
          <span class="text-[12px] leading-[14px] text-ink2"
            >${monthShort(hl, `${item.date.slice(0, 4)}-${month}`)}</span
          >
        </span>
        <span
          class="text-[16px] font-semibold leading-[22px] [overflow-wrap:anywhere]"
          >${flowTitle(hl, item)}</span
        >
        <span
          class="${cx(
            "whitespace-nowrap text-right text-[16px] font-bold leading-[22px] tabular-nums @[370px]:text-[17px]",
            flowTone(item),
          )}"
          >${flowAmount(hl, item)}</span
        >
        ${
          detail
            ? html`<span
                class="col-span-2 col-start-2 pb-1 text-[14px] leading-5 text-ink2 [overflow-wrap:anywhere]"
                >${detail}</span
              >`
            : ""
        }
      </button>
      <div
        class="${cx(
          "flex min-h-[26px] flex-wrap items-center gap-x-2.5 gap-y-1 pb-3 pl-[60px]",
          // Without a line of its own the label moves up, next to the day.
          detail ? "pt-0.5" : "-mt-[26px]",
        )}"
      >
        ${this._label(item)}
        <span class="text-[14px] leading-5 text-ink2">${flowWhere(item)}</span>
      </div>
      ${open ? this._more(item) : ""}
    </li>`;
  }

  private _label(item: FlowItem): TemplateResult {
    const hl = this.hass;
    if (item.question && canChange(hl, item))
      return html`<button
        type="button"
        data-pick
        class="${cx(
          "inline-flex min-h-[var(--fib-hit)] items-center gap-2 rounded-full border border-amber bg-amberbg px-3.5 text-[14px] font-semibold text-amber",
          pressable({ hover: "bright" }),
        )}"
        @click=${() => this._pick(item)}
      >
        ${icon("plus", { size: 16 })}${t(hl, "money.change.legend")}
      </button>`;
    const { text, icon: name } = flowLabel(hl, item);
    const own = this._categories.value?.categories.find(
      (c) => c.key === item.category,
    )?.icon;
    const glyph = name || own;
    return html`<span
      class="${cx(
        "inline-flex min-h-[26px] items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold",
        item.savings ? "bg-bluebg text-blueink" : "bg-card2 text-ink",
      )}"
      >${
        glyph
          ? html`<fib-icon
              class="${cx(
                "size-4 [--mdc-icon-size:16px]",
                !item.savings && "text-ink2",
              )}"
              icon=${glyph}
            ></fib-icon>`
          : ""
      }${text}</span
    >`;
  }

  /** The category of the shop: that answers the bridge's question. */
  private _pick({ question }: FlowItem): void {
    const shop = question?.name ?? "";
    openFinanceDialog(this, "change-category", {
      title: t(this.hass, "money.change.title", { shop }),
      params: { shop },
    });
  }

  private _more(item: FlowItem): TemplateResult {
    const hl = this.hass;
    return html`<div
      class="mb-3.5 rounded-[14px] bg-card2 px-4 py-3.5 text-ink"
    >
      ${
        item.description
          ? html`<p
              class="m-0 mb-1 text-[15px] leading-[22px] [overflow-wrap:anywhere]"
            >
              ${item.description}
            </p>`
          : ""
      }
      <p class="m-0 text-[14px] leading-5 text-ink2">
        ${[item.account, day(hl, item.date), item.time].filter(Boolean).join(", ")}
      </p>
      ${
        canChange(hl, item) && item.flow === "out"
          ? html`<div class="pt-3">
              ${actionButton(
                t(hl, "money.flow_list.change"),
                () =>
                  openFinanceDialog(
                    this,
                    "change-category",
                    changeCategory(hl, item),
                  ),
                "min-h-12! bg-card!",
              )}
            </div>`
          : ""
      }
    </div>`;
  }
}
