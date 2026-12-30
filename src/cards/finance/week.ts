/* "What do the next days look like?" The budget of the next seven days from
 * `sensor.household_day_budget`, today first, against a usual day (the dashed line),
 * with the income, bills, savings and holidays on each. The arrows, and a swipe on a
 * phone, go back seven days at a time to what was spent (`days`), next to the plan of
 * the pay period. Columns on a phone, a list once the card is wide; a day opens its
 * window. */
import { html, nothing, type TemplateResult } from "lit";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@/foundation/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import type { DaysResult, PastDayResult } from "./bank-api";
import { billRowName } from "./lib/bill-groups";
import {
  budgetTone,
  readDayBudget,
  type DayBudget,
  type PlanDay,
} from "./lib/day-budget";
import { dayEvents, type DayEvent } from "./lib/day-events";
import type { DialogKind, DialogSpec } from "./lib/dialog";
import { openFinanceDialog } from "./lib/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./lib/finance-card";
import {
  columnEuros,
  fromToday,
  euros,
  longDay,
  signedEuros,
  weekday,
} from "./lib/format";
import { icon, type IconName } from "./lib/icons";
import { categoryName } from "./lib/labels";
import {
  actionButton,
  iconButton,
  stripes,
  TONE,
  type Tone,
} from "./lib/parts";
import { PastWeeks, type WeekView } from "./lib/past-weeks";
import {
  dayLabel,
  daysOf,
  dayState,
  scaleOf,
  shownFirst,
  swipeStep,
  weekRange,
  weekTitle,
  type DayState,
  type Scale,
} from "./lib/weeks";
import { dayWindow } from "./lib/windows";
import { DAY_BUDGET } from "./lib/period-names";

const SCHEMA = [{ name: "entity", selector: { entity: { domain: "sensor" } } }];

// How far the highest amount fills a column, under the day's name, and a
// row, so the dashed line of a usual day is never at the very end.
const COLUMN_PCT = 66;
const ROW_PCT = 92;

// Two slanted lines through a column or a bar whose amount goes past the scale.
const COLUMN_CUT = "M0 7L40 1M0 11L40 5";
const BAR_CUT = "M2 12L7 0M8 12L13 0";
const CUT = "fill-none stroke-card stroke-2 [vector-effect:non-scaling-stroke]";

/** How much of the room an amount fills, up to all of it. */
const share = (amount: number, { top }: Scale, room: number): number =>
  (room * Math.min(amount, top)) / top;

// What fits under a column, and in a row of a past day.
const MAX_DOTS = 4;
const MAX_PILLS = 2;

// The columns of a row, from 800 px: day, bar, amount, sign, pills, arrow.
const ROW =
  "grid min-h-[66px] w-full grid-cols-[84px_minmax(0,1fr)_80px_24px_400px_20px] items-center gap-x-5 border-0 bg-transparent px-2 py-2 text-left text-ink";

// The click a browser may still send after a swipe.
const AFTER_SWIPE_MS = 400;

type OpenArgs = [kind: DialogKind, spec: DialogSpec];

const EVENT: Record<DayEvent["kind"], { dot: string; pill: string }> = {
  income: { dot: "bg-mint", pill: "bg-card2 text-ink" },
  bill: { dot: "bg-bar", pill: "bg-card2 text-muted" },
  savings: { dot: "bg-ink", pill: "bg-card2 text-muted" },
  holiday: { dot: "bg-muted", pill: "bg-card2 text-ink" },
};

/** A coming day; `over` when there is nothing to spend. */
const AHEAD: Record<Tone, string> = {
  good: "bg-day text-ink",
  over: "bg-dayover text-ink",
  savings: "",
  plain: "",
};

/** How a past day looks: its column, its bar, and the sign that says the same. */
const PAST: Record<
  DayState,
  { column: string; bar: string; sign: IconName | null; mark: string }
> = {
  within: {
    column: "bg-day text-ink",
    bar: "bg-mint",
    sign: "check",
    mark: "text-mint",
  },
  over: {
    column: "bg-dayover text-ink",
    bar: "bg-orange",
    sign: "up",
    mark: "text-orange",
  },
  open: { column: "text-ink", bar: "", sign: "clock", mark: "text-muted" },
  quiet: { column: "bg-line text-ink", bar: "bg-muted", sign: null, mark: "" },
};

// Pills side by side would read as one word.
const spaced = (pills: TemplateResult[]): unknown[] =>
  pills.flatMap((pill) => [pill, " "]);

const dayOfMonth = (iso: string): number => Number(iso.slice(8, 10));

/** One day, ready to draw. */
interface DayView {
  day: PlanDay;
  today: boolean;
  tone: Tone;
  events: DayEvent[];
  open: () => void;
}

@registerCard(
  "fibbers-week",
  "Fibbers Week",
  "The next seven days: what each can take, and the income, bills, transfers and holidays on it. Needs Fibbers Bridge.",
  { docs: "cards-finance-week", preview: false },
)
export class FibbersWeek extends FinanceCard {
  protected readonly grid = { rows: 5 };

  protected readonly defaultEntity = DAY_BUDGET;

  protected readonly surfaceClass = "";

  static getStubConfig(): FinanceCardConfig {
    return { type: "custom:fibbers-week" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  private _weeks = new PastWeeks(this, () => {
    const sensor = this.hass?.states[this.entityId()];
    const today = sensor && readDayBudget(sensor.attributes)?.today.date;
    return sensor && today ? { sensor, today } : null;
  });

  // Where a touch started; none once a second finger came or it scrolled.
  private _touch: { x: number; y: number } | null = null;

  private _swipedAt = 0;

  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const m = readDayBudget(st.attributes);
      if (!m) return this.empty(t(this.hass, "money.today.empty"));
      return this._content(m);
    });
  }

  // ---- back in time ---------------------------------------------------------

  private _content(m: DayBudget): TemplateResult {
    const hl = this.hass;
    const { view } = this._weeks;
    const { back } = view;
    const result = view.state === "ready" ? view.result : null;
    const { title, sub } = weekTitle(
      hl,
      m.today.date,
      back,
      result && result.days.reduce((sum, d) => sum + d.spent, 0),
    );
    return html`<div
        class="flex items-center justify-between gap-3 @[800px]:min-h-12"
      >
        <div class="min-w-0" aria-live="polite">
          <h2
            class="m-0 text-[18px] font-semibold leading-tight text-ink @[800px]:text-[20px]"
          >
            ${title}
          </h2>
          <div
            class="${cx(
              "mt-0.5 text-small leading-5 text-muted tabular-nums",
              this._subHeight(m.today.date),
            )}"
          >
            ${sub}
          </div>
        </div>
        <div class="flex shrink-0 items-center gap-2">
          <div class="mr-4 hidden @[800px]:block">
            ${this._usual(m.usualPerDay)}
          </div>
          <div class="hidden @[800px]:block">${this._home(back)}</div>
          ${iconButton(
            "back",
            t(hl, "money.week.earlier"),
            this._weeks.oldest ? null : () => this._weeks.go(back + 1),
          )}
          ${iconButton(
            "open",
            t(hl, "money.week.later"),
            back ? () => this._weeks.go(back - 1) : null,
          )}
        </div>
      </div>
      <div
        class="mt-3.5 grid grid-cols-1 [touch-action:pan-y_pinch-zoom]"
        @touchstart=${this._touchStart}
        @touchend=${this._touchEnd}
        @touchcancel=${this._touchCancel}
      >
        <div
          class="${cx("[grid-area:1/1]", this._covers(view) && "invisible")}"
        >
          ${this._next(m)}
        </div>
        ${this._past(m, view)}
      </div>
      <div
        class="mt-3.5 flex h-11 items-center justify-between gap-3 @[800px]:hidden"
      >
        <div>${this._usual(m.usualPerDay)}</div>
        ${this._home(back)}
      </div>`;
  }

  // Two lines where the longest one doesn't fit on one, so that every view
  // is as high: a narrow card, and the days a range has a year in it.
  private _subHeight(today: string): string {
    const { start } = weekRange(today, 1);
    return start.slice(0, 4) === today.slice(0, 4)
      ? "min-h-10 @[330px]:min-h-5"
      : "min-h-10 @[500px]:min-h-5";
  }

  // The next seven days stay below what is shown instead, unseen, so the
  // card keeps their height.
  private _covers(view: WeekView): boolean {
    return view.state === "loading" ? view.old?.back !== 0 : view.back > 0;
  }

  /** What is shown over the next seven days. */
  private _past(m: DayBudget, view: WeekView): TemplateResult | string {
    if (view.state === "failed") return this._failed();
    if (view.state === "loading") {
      const { old } = view;
      if (!old) return this._over(this._grey());
      return old.result
        ? this._over(this._days(m, old.back, old.result), true)
        : this._over("", true);
    }
    return view.result ? this._over(this._days(m, view.back, view.result)) : "";
  }

  // `busy` dims what is there and takes the taps.
  private _over(days: TemplateResult | string, busy = false): TemplateResult {
    return html`<div
      class="${cx(
        "relative grid grid-cols-1 [grid-area:1/1]",
        busy && "after:absolute after:inset-0 after:bg-card/50",
      )}"
      aria-busy=${busy ? "true" : nothing}
      ?inert=${busy}
    >
      ${days}
    </div>`;
  }

  private _failed(): TemplateResult {
    const hl = this.hass;
    return html`<div
      class="flex flex-col items-center justify-center gap-3 text-center [grid-area:1/1]"
      role="status"
    >
      <p class="m-0 text-[15px] text-ink">${t(hl, "money.week.failed")}</p>
      ${actionButton(t(hl, "money.state.retry"), () => this._weeks.retry())}
    </div>`;
  }

  // Seven columns or rows without anything in them.
  private _grey(): TemplateResult {
    const block =
      "animate-pulse rounded-box bg-card2 motion-reduce:animate-none";
    const seven = Array.from({ length: 7 });
    return html`<span class="sr-only" role="status"
        >${t(this.hass, "money.state.loading")}</span
      >
      <div class="grid grid-cols-7 gap-1.5 @[800px]:hidden" aria-hidden="true">
        ${seven.map(() => html`<div class="${cx(block, "h-[170px]")}"></div>`)}
      </div>
      <div
        class="hidden auto-rows-fr grid-cols-1 gap-2 @[800px]:grid"
        aria-hidden="true"
      >
        ${seven.map(() => html`<div class="${block}"></div>`)}
      </div>`;
  }

  private _usual(usual: number | null): TemplateResult | string {
    const hl = this.hass;
    return usual
      ? html`<span class="flex items-center gap-2 text-small text-muted"
          ><span
            class="w-5 border-t-2 border-dashed border-muted"
            aria-hidden="true"
          ></span
          >${t(hl, "money.today.usual_line", { amount: euros(hl, usual) })}</span
        >`
      : "";
  }

  private _home(back: number): TemplateResult | string {
    if (!back) return "";
    return html`<button
      type="button"
      class="${cx(
        "flex h-11 items-center gap-1.5 whitespace-nowrap rounded-box border border-mint bg-mintbg pl-4 pr-3.5 text-small font-semibold text-mint",
        pressable({ hover: "bright" }),
      )}"
      @click=${this._goHome}
    >
      ${t(this.hass, "money.today.week")} ${icon("forward")}
    </button>`;
  }

  // The button is gone after it: the focus goes to the way back.
  private async _goHome(): Promise<void> {
    this._weeks.go(0);
    await this.updateComplete;
    this.renderRoot
      .querySelector<HTMLElement>(
        `button[aria-label="${t(this.hass, "money.week.earlier")}"]`,
      )
      ?.focus();
  }

  // Lit calls these with the card as `this`.
  private _touchStart(e: TouchEvent): void {
    const [touch] = e.touches;
    this._touch =
      e.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
  }

  private _touchEnd(e: TouchEvent): void {
    const from = this._touch;
    this._touch = null;
    if (!from) return;
    const [touch] = e.changedTouches;
    const step = swipeStep(touch.clientX - from.x, touch.clientY - from.y);
    if (!step) return;
    this._swipedAt = Date.now();
    this._weeks.go(this._weeks.back + step);
  }

  private _touchCancel(): void {
    this._touch = null;
  }

  // A swipe that ends on a day doesn't open it.
  private _open(...[kind, spec]: OpenArgs): void {
    if (Date.now() - this._swipedAt > AFTER_SWIPE_MS)
      openFinanceDialog(this, kind, spec);
  }

  // ---- the next seven days --------------------------------------------------

  private _next(m: DayBudget): TemplateResult {
    const usual = m.usualPerDay;
    const days = m.days.slice(0, 7).map((d, i) => this._view(m, d, i === 0));
    const scale = scaleOf(
      days.map((d) => d.day.budget),
      usual,
    );
    return html`<ol
        class="m-0 grid list-none grid-cols-7 gap-1.5 p-0 @[800px]:hidden"
      >
        ${days.map((d) => this._column(d, scale, usual))}
      </ol>
      <ol
        class="m-0 hidden list-none grid-cols-1 border-t border-line p-0 @[800px]:grid"
      >
        ${days.map((d) => this._row(d, scale, usual))}
      </ol>`;
  }

  private _view(m: DayBudget, d: PlanDay, today: boolean): DayView {
    const hl = this.hass;
    return {
      day: d,
      today,
      // Today is over when more was spent than it had.
      tone: today
        ? budgetTone(m.today.budget, m.today.left)
        : budgetTone(d.budget),
      events: dayEvents(m, d),
      open: () =>
        this._open(
          "day",
          dayWindow(
            hl,
            d.date,
            { entity: this.entityId() },
            [fromToday(hl, d.date, m.today.date), d.holiday]
              .filter(Boolean)
              .join(", "),
          ),
        ),
    };
  }

  private _column(
    { day: d, today, tone, events, open }: DayView,
    scale: Scale,
    usual: number | null,
  ): TemplateResult {
    return html`<li class="min-w-0">
      ${this._columnButton(
        {
          date: d.date,
          today,
          says: this._nextSays(d, events),
          open,
          fill: today ? cx(TONE[tone].fill, "text-bg") : AHEAD[tone],
          amount: d.budget,
        },
        scale,
        usual,
        html`<span class="flex gap-0.5"
          >${events
            .slice(0, MAX_DOTS)
            .map(
              (e) =>
                html`<span
                  class="${cx("size-1.5 rounded-full", EVENT[e.kind].dot)}"
                ></span>`,
            )}</span
        >`,
      )}
    </li>`;
  }

  // "Friday 7 March", "€42", "Rent −€845".
  private _nextSays(d: PlanDay, events: DayEvent[]): string[] {
    const hl = this.hass;
    return [
      longDay(hl, d.date),
      euros(hl, d.budget),
      ...this._eventWords(events),
    ];
  }

  private _eventWords(events: DayEvent[]): string[] {
    return events.map((e) => {
      const { name, amount } = this._words(e);
      return `${name} ${amount}`.trim();
    });
  }

  /** A day as a column: filled up to its amount, with `below` under it. */
  private _columnButton(
    c: {
      date: string;
      today?: boolean;
      says: string[];
      open: () => void;
      fill: string;
      style?: string;
      amount: number;
    },
    scale: Scale,
    usual: number | null,
    below: unknown,
  ): TemplateResult {
    const hl = this.hass;
    return html`<button
      type="button"
      class="${cx(
        "flex w-full flex-col gap-2 border-0 bg-transparent p-0 text-ink",
        pressable({ hover: "bright" }),
      )}"
      aria-label=${shownFirst(
        [this._rowName(c.date), columnEuros(hl, c.amount)],
        c.says,
      )}
      @click=${c.open}
    >
      <span
        class="relative flex h-[170px] w-full flex-col items-center overflow-hidden rounded-box bg-card2 pt-2"
      >
        ${this._columnName(c.date, c.today)}
        <span
          class="${cx("absolute inset-x-0 bottom-0", c.fill)}"
          style="height: max(34px, ${share(c.amount, scale, COLUMN_PCT)}%); ${c.style ?? ""}"
        >
          ${
            scale.cut(c.amount)
              ? html`<svg
                  class="absolute inset-x-0 top-2 h-3 w-full"
                  viewBox="0 0 40 12"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  data-cut
                >
                  <path d=${COLUMN_CUT} class="${CUT}"></path>
                </svg>`
              : ""
          }
          <span
            class="absolute inset-x-0 bottom-2.5 text-center text-[13px] font-bold tracking-[-0.02em] tabular-nums"
            data-amount
            >${columnEuros(hl, c.amount)}</span
          >
        </span>
        ${
          usual
            ? html`<span
                class="absolute inset-x-0 border-t-2 border-dashed border-bar"
                style="bottom: ${share(usual, scale, COLUMN_PCT)}%"
                aria-hidden="true"
                data-usual
              ></span>`
            : ""
        }
      </span>
      <span
        class="flex h-4 items-center justify-center self-center"
        aria-hidden="true"
        >${below}</span
      >
    </button>`;
  }

  private _columnName(iso: string, today = false): TemplateResult {
    return html`<span
        class="${cx(
          "relative text-[13px]",
          today ? "font-semibold text-mint" : "text-muted",
        )}"
        >${weekday(this.hass, iso)}</span
      >
      <span class="relative text-[15px] font-semibold leading-tight"
        >${dayOfMonth(iso)}</span
      >`;
  }

  private _row(
    { day: d, today, tone, events, open }: DayView,
    scale: Scale,
    usual: number | null,
  ): TemplateResult {
    const hl = this.hass;
    // Without the line of a usual day the highest day fills its bar.
    const full = usual ? ROW_PCT : 100;
    return html`<li class="border-b border-line last:border-b-0">
      ${this._rowButton(
        {
          name: today ? t(hl, "money.today.today") : this._rowName(d.date),
          today,
          says: this._nextSays(d, events),
          open,
          width: Math.max(4, share(d.budget, scale, full)),
          fill: TONE[tone].fill,
          usualAt: usual ? share(usual, scale, full) : null,
          cut: scale.cut(d.budget),
          amount: d.budget,
          tone: tone === "over" ? "text-orange" : "",
          pills: this._eventWords(events),
        },
        "",
        html`<span class="flex flex-wrap gap-1.5"
          >${spaced(events.map((e) => this._pill(e)))}</span
        >`,
      )}
    </li>`;
  }

  private _rowName(iso: string): string {
    return `${weekday(this.hass, iso)} ${dayOfMonth(iso)}`;
  }

  /** A day as a row: its bar, the amount, a sign and the pills. */
  private _rowButton(
    r: {
      name: string;
      today?: boolean;
      says: string[];
      open: () => void;
      width: number;
      fill: string;
      style?: string;
      usualAt: number | null;
      /** The amount goes past the end of the bar. */
      cut: boolean;
      amount: number;
      tone?: string;
      /** The pills in words. */
      pills: string[];
    },
    sign: unknown,
    pills: unknown,
  ): TemplateResult {
    return html`<button
      type="button"
      class="${cx(ROW, pressable({ hover: "bright" }))}"
      aria-label=${shownFirst(
        [r.name, euros(this.hass, r.amount), ...r.pills],
        r.says,
      )}
      @click=${r.open}
    >
      <span class="${cx("text-[15px] font-semibold", r.today && "text-mint")}"
        >${r.name}</span
      >
      <span class="min-w-0">
        <span class="relative block h-3 rounded-box bg-track">
          <span
            class="${cx("block h-full rounded-box", r.fill)}"
            style="width: ${r.width}%; ${r.style ?? ""}"
          ></span>
          ${
            r.cut
              ? html`<svg
                  class="absolute top-0 h-3 w-4 -translate-x-[26px]"
                  style="left: ${r.width}%"
                  viewBox="0 0 16 12"
                  aria-hidden="true"
                  data-cut
                >
                  <path d=${BAR_CUT} class="${CUT}"></path>
                </svg>`
              : ""
          }
          ${
            r.usualAt == null
              ? ""
              : html`<span
                  class="absolute -inset-y-1 border-l-2 border-dashed border-muted"
                  style="left: ${r.usualAt}%"
                ></span>`
          }
        </span>
      </span>
      <span
        class="${cx("text-right font-number text-[26px] leading-none tabular-nums", r.tone)}"
        >${euros(this.hass, r.amount)}</span
      >
      <span class="grid place-items-center">${sign}</span>
      ${pills} ${icon("open", { cls: "text-muted" })}
    </button>`;
  }

  // ---- seven past days ------------------------------------------------------

  private _days(
    m: DayBudget,
    back: number,
    { days }: DaysResult,
  ): TemplateResult {
    const usual = m.usualPerDay;
    const scale = scaleOf(
      days.map((d) => d.spent),
      usual,
    );
    const found = new Map(days.map((d) => [d.date, d]));
    const all = daysOf(weekRange(m.today.date, back));
    // A day before the first payments stays empty.
    return html`<ol
        class="m-0 grid list-none grid-cols-7 content-start gap-1.5 p-0 @[800px]:hidden"
      >
        ${all.map((iso) => {
          const d = found.get(iso);
          return html`<li class="min-w-0">
            ${d ? this._pastColumn(d, scale, usual) : this._emptyColumn(iso)}
          </li>`;
        })}
      </ol>
      <ol
        class="m-0 hidden list-none grid-cols-1 content-start border-t border-line p-0 @[800px]:grid"
      >
        ${all.map((iso) => {
          const d = found.get(iso);
          return html`<li class="border-b border-line last:border-b-0">
            ${d ? this._pastRow(d, scale, usual) : this._emptyRow(iso)}
          </li>`;
        })}
      </ol>`;
  }

  private _openPast(d: PastDayResult): void {
    this._open("day", dayWindow(this.hass, d.date, { past: true }));
  }

  private _sign(state: DayState, size: number): TemplateResult | string {
    const { sign, mark } = PAST[state];
    return sign ? icon(sign, { size, stroke: 2.75, cls: mark }) : "";
  }

  private _pastColumn(
    d: PastDayResult,
    scale: Scale,
    usual: number | null,
  ): TemplateResult {
    const state = dayState(d);
    return this._columnButton(
      {
        date: d.date,
        says: [dayLabel(this.hass, longDay(this.hass, d.date), d)],
        open: () => this._openPast(d),
        fill: d.spent < 0 ? "" : PAST[state].column,
        style: state === "open" ? stripes(5) : "",
        amount: d.spent,
      },
      scale,
      usual,
      this._sign(state, 16),
    );
  }

  private _emptyColumn(iso: string): TemplateResult {
    return html`<div
      class="flex h-[170px] flex-col items-center rounded-box bg-card2 pt-2"
    >
      ${this._columnName(iso)}
    </div>`;
  }

  private _pastRow(
    d: PastDayResult,
    scale: Scale,
    usual: number | null,
  ): TemplateResult {
    const hl = this.hass;
    const state = dayState(d);
    const full = usual ? ROW_PCT : 100;
    return this._rowButton(
      {
        name: this._rowName(d.date),
        says: [dayLabel(hl, longDay(hl, d.date), d)],
        open: () => this._openPast(d),
        width: d.spent > 0 ? Math.max(3, share(d.spent, scale, full)) : 0,
        fill: PAST[state].bar,
        style:
          state === "open"
            ? stripes(4, "var(--color-muted)", "var(--color-line)")
            : "",
        usualAt: usual ? share(usual, scale, full) : null,
        cut: scale.cut(d.spent),
        amount: d.spent,
        pills: this._categoryWords(d),
      },
      this._sign(state, 20),
      this._categories(d),
    );
  }

  private _emptyRow(iso: string): TemplateResult {
    return html`<div class="${ROW}">
      <span class="text-[15px] font-semibold text-muted"
        >${this._rowName(iso)}</span
      >
    </div>`;
  }

  // What `_categories` shows, for the name of the row.
  private _categoryWords({ categories, complete }: PastDayResult): string[] {
    const hl = this.hass;
    const more = categories.length - MAX_PILLS;
    return [
      ...categories
        .slice(0, MAX_PILLS)
        .map((c) => `${categoryName(hl, c.label)} ${euros(hl, c.amount)}`),
      more > 0 ? `+${more}` : "",
      complete ? "" : t(hl, "money.week.so_far"),
    ];
  }

  // The largest categories; one line, or the row would grow.
  private _categories({ categories, complete }: PastDayResult): TemplateResult {
    const hl = this.hass;
    const more = categories.length - MAX_PILLS;
    const cls = "rounded-box bg-track px-2.5 py-1 text-[13px] text-ink";
    return html`<span class="flex min-w-0 items-center gap-1.5"
      >${spaced(
        categories
          .slice(0, MAX_PILLS)
          .map(
            (c) =>
              html`<span class="${cx(cls, "min-w-0 truncate")}"
                >${categoryName(hl, c.label)}
                <b class="font-semibold tabular-nums"
                  >${euros(hl, c.amount)}</b
                ></span
              >`,
          ),
      )}${
        more > 0
          ? html`<span class="${cx(cls, "shrink-0 tabular-nums")}"
              >${`+${more}`}</span
            > `
          : ""
      }${
        complete
          ? ""
          : html`<span class="shrink-0 pl-1 text-[13px] text-muted"
              >${t(hl, "money.week.so_far")}</span
            >`
      }</span
    >`;
  }

  private _pill(e: DayEvent): TemplateResult {
    const { name, amount } = this._words(e);
    return html`<span
      class="${cx(
        "max-w-full truncate rounded-box px-2.5 py-1 text-[13px]",
        EVENT[e.kind].pill,
      )}"
      >${name}
      ${
        amount ? html`<b class="font-semibold tabular-nums">${amount}</b>` : ""
      }</span
    >`;
  }

  /** What an event is called, and its amount with a sign. */
  private _words(e: DayEvent): { name: string; amount: string } {
    const hl = this.hass;
    switch (e.kind) {
      case "income":
        return {
          name: t(hl, "money.day_note.income_expected", {
            person: e.income.person,
          }),
          amount: signedEuros(hl, e.income.amount),
        };
      case "bill":
        return {
          name: billRowName(hl, e.bill),
          amount: signedEuros(hl, -e.bill.total),
        };
      case "savings":
        return {
          name: t(hl, "money.flow.savings"),
          amount: signedEuros(hl, -e.amount),
        };
      default:
        return { name: e.name, amount: "" };
    }
  }
}
