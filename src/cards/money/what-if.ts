/* ================================================================== *
 * fibbers-what-if — what if we spend more or less? A slider over daily
 * amounts; for each, Fibbers Bridge's `bank_budget` says where the savings
 * end on the goal date and how far that is from the goal. It has every
 * whole euro, starts at the pace since payday and marks what the goal allows,
 * the pace and a usual day; with `per_day` set, only those amounts. All are
 * asked in one call.
 * Admin only, as the bridge's command is.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import type { BankBudgetResult, WhatIf } from "./bank-api";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { date, euros } from "./finance/format";
import { cardTitle, TONE } from "./finance/parts";
import { goalDifference, readSavings, sliderAmounts } from "./finance/savings";
import { BridgeQuery } from "./finance/store";

export interface WhatIfConfig extends FinanceCardConfig {
  /** The daily amounts the slider offers, 1 to 10, in place of every euro. */
  per_day?: number[];
}

/** An amount on the slider that means something. */
interface Mark {
  name: "goal" | "pace" | "usual";
  perDay: number;
  /** Where the savings end, for the amount to the cent. */
  outcome?: WhatIf;
}

// A shape each, so they differ without their colour too.
const SHAPE: Record<Mark["name"], string> = {
  goal: "bg-blue [clip-path:polygon(50%_0,100%_100%,0_100%)]",
  pace: "bg-ink rounded-full",
  usual: "bg-ink2 rotate-45 scale-75",
};

const shape = (name: Mark["name"]): string =>
  cx("block size-2.5 shrink-0", SHAPE[name]);

const SCHEMA = [
  {
    name: "per_day",
    selector: { number: { min: 1, mode: "box", unit_of_measurement: "€" } },
    multiple: true,
  },
];

/** Where the savings end for another daily amount. */
@customElement("fibbers-what-if")
export class FibbersWhatIf extends FinanceCard<WhatIfConfig> {
  protected readonly grid = { rows: 5 };

  protected readonly defaultEntity = "sensor.household_savings";

  /** The slider's position; unset until the reader moves it. */
  @state() private _index?: number;

  private _query = new BridgeQuery(this, () =>
    this.config && this._amounts().length
      ? ["bank_budget", { per_day: this._amounts() }]
      : null,
  );

  static getStubConfig(): WhatIfConfig {
    return { type: "custom:fibbers-what-if" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** per_day, when set, is 1 to 10 amounts above zero. */
  protected configProblem(config: WhatIfConfig): string | null {
    const p = config.per_day;
    if (p == null) return null;
    const ok =
      Array.isArray(p) &&
      p.length >= 1 &&
      p.length <= 10 &&
      p.every((n) => typeof n === "number" && n > 0);
    return ok ? null : "per_day must be 1 to 10 amounts above zero";
  }

  /** The amounts to mark; none without a goal or with its own amounts. */
  private _marks(): Mark[] {
    const st = this.hass?.states[this.entityId()];
    const outlook = st && readSavings(st.state, st.attributes)?.goal?.outlook;
    if (!outlook || this.config.per_day) return [];
    const { maxPerDay, pace, usual } = outlook;
    const marks: Mark[] = [{ name: "goal", perDay: maxPerDay }];
    if (pace) marks.push({ name: "pace", perDay: pace.per_day, outcome: pace });
    if (usual)
      marks.push({ name: "usual", perDay: usual.per_day, outcome: usual });
    return marks;
  }

  private _amounts(): number[] {
    const own = this.config.per_day;
    if (own) return [...own].sort((a, b) => a - b);
    const marks = this._marks();
    return marks.length ? sliderAmounts(marks.map((m) => m.perDay)) : [];
  }

  /** The slider and where the savings end. */
  protected content(): TemplateResult {
    const noGoal = (): TemplateResult =>
      this.empty(t(this.hass, "money.goal.no_goal"));
    if (!this._amounts().length) return this.withSensor(noGoal);
    return this.withQuery(this._query, (r) =>
      r.goal && r.what_if.length ? this._whatIf(r) : noGoal(),
    );
  }

  private _whatIf(r: BankBudgetResult): TemplateResult {
    const hl = this.hass;
    const options = r.what_if;
    const marks = this._marks()
      .map((m) => ({
        ...m,
        at: options.findIndex((o) => o.per_day === Math.round(m.perDay)),
      }))
      .filter((m) => m.at >= 0);
    const i = Math.min(
      this._index ?? this._start(options, marks),
      options.length - 1,
    );
    // On a mark its own outcome, as the goal card and its window show it.
    const here = marks.filter((m) => m.at === i);
    const pick = here.find((m) => m.outcome)?.outcome ?? options[i];
    const amount = euros(hl, options[i].per_day);
    return html`${cardTitle(t(hl, "money.whatif.title"))}
      <div class="grid grid-cols-1">
        <div class="flex items-baseline justify-between gap-3">
          <label for="per-day" class="text-[15px] text-ink2"
            >${t(hl, "money.whatif.label")}</label
          >
          <b class="shrink-0 text-[22px] tabular-nums text-ink">${amount}</b>
        </div>
        <input
          id="per-day"
          type="range"
          class="h-11 w-full [accent-color:var(--color-accent)]"
          min="0"
          max=${options.length - 1}
          step="1"
          .value=${String(i)}
          aria-valuetext=${[
            t(hl, "money.whatif.per_day", { amount }),
            ...here.map((m) => this._word(m)),
          ].join(", ")}
          @input=${(e: Event) => {
            this._index = Number((e.target as HTMLInputElement).value);
          }}
        />
        ${marks.length ? this._legend(marks, options.length - 1) : ""}
      </div>
      ${this._result(pick, r.goal?.goal_date ?? "")}`;
  }

  // At the pace since payday, or what the goal allows; without marks on the
  // most that still reaches the goal.
  private _start(
    options: WhatIf[],
    marks: (Pick<Mark, "name"> & { at: number })[],
  ): number {
    const at = (name: Mark["name"]) => marks.find((m) => m.name === name)?.at;
    const fits = options.map((o) => o.difference >= 0).lastIndexOf(true);
    return at("pace") ?? at("goal") ?? Math.max(0, fits);
  }

  private _word({ name }: Mark): string {
    return t(this.hass, `money.whatif.mark.${name}`);
  }

  /** The marks under the slider, then what each of them is. */
  private _legend(
    marks: (Mark & { at: number })[],
    last: number,
  ): TemplateResult {
    // The slider's thumb is 16 px, so its middle stops 8 px from the ends.
    return html`<div class="relative mx-2 h-4" aria-hidden="true">
        ${marks.map(
          (m) =>
            html`<span
              class="absolute top-0 -translate-x-1/2"
              style="left: ${(100 * m.at) / last}%"
              ><span class="${shape(m.name)}"></span
            ></span>`,
        )}
      </div>
      <ul
        class="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[13px] text-ink2"
      >
        ${marks.map(
          (m) =>
            html`<li class="flex items-center gap-1.5">
              <span class="${shape(m.name)}" aria-hidden="true"></span>
              ${this._word(m)}
              <b class="tabular-nums text-ink">${euros(this.hass, m.perDay)}</b>
            </li>`,
        )}
      </ul>`;
  }

  private _result(w: WhatIf, goalDate: string): TemplateResult {
    const hl = this.hass;
    const tone = TONE[w.difference >= 0 ? "good" : "reserved"].text;
    return html`<div
      class="flex items-baseline justify-between gap-3"
      role="status"
    >
      <span class="text-[15px] text-ink2"
        >${t(hl, "money.whatif.on", { date: date(hl, goalDate) })}</span
      >
      <span class="text-right"
        ><b class="${cx("text-[28px] leading-tight tabular-nums", tone)}"
          >${euros(hl, w.projected)}</b
        >
        <span class="${cx("block text-[14px] font-semibold", tone)}"
          >${goalDifference(hl, w.difference)}</span
        ></span
      >
    </div>`;
  }
}
