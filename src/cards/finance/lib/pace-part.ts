/* "Are we on pace?" on the savings circle: when the plan reaches the goal and when our
 * habits do, and under it what was saved in each pay period. */
import { html, type TemplateResult } from "lit";

import { t } from "@shared/i18n";
import { cx } from "@/foundation/variants";

import { columnAmount, date, euros, monthName, monthShort } from "./format";
import { LATER, SAVED } from "./goal-circle";
import { paceBars, type PaceBar, type PaceKind } from "./pace";
import { stripes, TONE, type Tone } from "./parts";
import { barLabels } from "./pay-periods";
import type { Habits } from "./savings";

const FILL: Record<PaceKind, string> = {
  made: `background: ${SAVED}`,
  short: `background: ${LATER}`,
  open: stripes(4, "var(--color-muted)", "var(--color-line)"),
  taken: "background: var(--color-orange)",
};

/** A text with the parts between asterisks in bold. */
const withBold = (text: string): unknown[] =>
  text.split("*").map((part, i) => (i % 2 ? html`<b>${part}</b>` : part));

const outcome = (name: string, value: string, tone: Tone): TemplateResult =>
  html`<div class="flex-1 basis-[calc(50%-6px)] whitespace-nowrap">
    <dt class="text-small text-muted" data-text>${name}</dt>
    <dd
      class="${cx(
        "m-0 text-title font-bold leading-tight tabular-nums @[900px]:text-[30px]",
        TONE[tone].text,
      )}"
      data-text
    >
      ${value}
    </dd>
  </div>`;

function dates(
  hl: unknown,
  planned: string,
  reachedOn: string | null,
): TemplateResult {
  const years = reachedOn && reachedOn.slice(0, 4) !== planned.slice(0, 4);
  const written = (iso: string): string =>
    years ? `${date(hl, iso)} ${iso.slice(0, 4)}` : date(hl, iso);
  return html`<dl class="m-0 flex flex-wrap gap-x-3 gap-y-2">
    ${outcome(t(hl, "money.on_pace.plan"), written(planned), "good")}
    ${outcome(
      t(hl, "money.on_pace.habits"),
      reachedOn ? written(reachedOn) : t(hl, "money.on_pace.never"),
      reachedOn && reachedOn <= planned ? "good" : "reserved",
    )}
  </dl>`;
}

function sentence(hl: unknown, needed: number, habits: Habits): string {
  const { made, of, perPayday } = habits;
  return [
    t(hl, "money.on_pace.needs", { amount: euros(hl, needed) }),
    made
      ? t(hl, "money.on_pace.made", { made, of })
      : t(hl, "money.on_pace.made_none"),
    t(hl, "money.on_pace.average", { amount: euros(hl, perPayday) }),
  ].join(" ");
}

function bar(hl: unknown, b: PaceBar, day: boolean): TemplateResult {
  const month = b.start.slice(0, 7);
  const taken = b.kind === "taken";
  let says = b.partial ? "saved_so_far" : "saved";
  if (taken) says = "taken";
  return html`<li class="min-w-0">
    <span class="sr-only"
      >${t(hl, `money.on_pace.${says}`, {
        name: day ? date(hl, b.start) : monthName(hl, month),
        amount: euros(hl, Math.abs(b.saved)),
      })}</span
    >
    <span class="contents" aria-hidden="true">
      <span
        class="flex h-[calc(var(--bar)+18px)] flex-col items-center justify-end gap-0.5"
      >
        ${
          taken || b.kind === "made"
            ? html`<span
                class="${cx(
                  "relative z-[1] whitespace-nowrap text-caption font-bold leading-[14px] tracking-[-0.04em] tabular-nums",
                  taken ? "bg-card text-orange" : "text-ink",
                )}"
                data-text
                >${columnAmount(hl, b.saved)}</span
              >`
            : ""
        }
        <span
          class="${cx(
            "block min-h-[3px] w-full max-w-[70px]",
            !taken && "rounded-t-box",
          )}"
          style="height: calc(var(--bar) * ${b.height}); ${FILL[b.kind]}"
          data-bar
        ></span>
      </span>
      <span
        class="mt-1 block text-center text-caption leading-5 text-muted"
        data-text
        >${day ? date(hl, b.start) : monthShort(hl, month)}</span
      >
    </span>
  </li>`;
}

/**
 * The part, below the list or beside it. `planned` is the day the plan reaches the
 * goal, `needed` what each payday has to add for that.
 */
export function pacePart(
  hl: unknown,
  planned: string,
  needed: number,
  habits: Habits,
): TemplateResult {
  const { bars, line } = paceBars(habits.periods, needed);
  const labels = barLabels(bars.map((b) => b.start));
  return html`<div
    class="mt-4 grid grid-cols-1 content-center gap-3 border-0 border-t border-solid border-line pt-4 @[900px]:col-span-2 @[900px]:mt-8 @[900px]:grid-cols-[480px_minmax(0,1fr)] @[900px]:items-center @[900px]:gap-12 @[900px]:pt-6 @[1280px]:col-span-1 @[1280px]:col-start-3 @[1280px]:row-span-2 @[1280px]:row-start-1 @[1280px]:mt-0 @[1280px]:grid-cols-1 @[1280px]:gap-3 @[1280px]:border-l @[1280px]:border-t-0 @[1280px]:pl-12 @[1280px]:pt-0"
    data-pace
  >
    <div class="grid grid-cols-1 gap-3">
      <h3 class="m-0 text-body font-semibold text-muted" data-text>
        ${t(hl, "money.on_pace.title")}
      </h3>
      ${dates(hl, planned, habits.reachedOn)}
      <p class="m-0 text-small leading-[21px]" data-text>
        ${withBold(sentence(hl, needed, habits))}
      </p>
    </div>
    <div class="grid grid-cols-1 gap-3" data-bars>
      <div class="relative [--bar:86px] @[900px]:[--bar:130px]">
        <ol
          class="m-0 grid auto-cols-fr grid-flow-col list-none gap-1.5 p-0"
          aria-label=${t(hl, "money.on_pace.list")}
        >
          ${bars.map((b, i) => bar(hl, b, labels[i].day))}
        </ol>
        <div
          class="absolute inset-x-0 border-0 border-t border-dashed border-muted"
          style="top: calc(18px + var(--bar) * ${1 - line})"
          aria-hidden="true"
        ></div>
      </div>
      <p class="m-0 flex items-center gap-2 text-small text-muted">
        <span
          class="w-[18px] shrink-0 border-0 border-t border-dashed border-muted"
          aria-hidden="true"
        ></span>
        <span data-text
          >${t(hl, "money.on_pace.line", { amount: euros(hl, needed) })}</span
        >
      </p>
    </div>
  </div>`;
}
