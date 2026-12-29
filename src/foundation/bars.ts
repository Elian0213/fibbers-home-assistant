/* Amounts as shapes: bars, blocks, a ring and two charts. A shape is decoration for a screen reader,
 * unless it has something to say of its own: its card has the same numbers as text. */
import { html, nothing, svg, type TemplateResult } from "lit";

import { clamp } from "@shared/util";
import { cx } from "@/foundation/variants";

import { type } from "./type";

/** What a color of a bar means. Literal classes for Tailwind. */
const FILL = {
  mint: "bg-mint",
  soft: "bg-mintsoft",
  ink: "bg-ink",
  orange: "bg-orange",
  bar: "bg-bar",
  bar2: "bg-bar2",
  day: "bg-day",
  dayover: "bg-dayover",
  track: "bg-track",
} as const;
const COLOR = {
  mint: "var(--color-mint)",
  soft: "var(--color-mintsoft)",
  ink: "var(--color-ink)",
  orange: "var(--color-orange)",
  bar: "var(--color-bar)",
  bar2: "var(--color-bar2)",
  day: "var(--color-day)",
  dayover: "var(--color-dayover)",
  track: "var(--color-track)",
} as const;
export type Fill = keyof typeof FILL;

const percent = (share: number): number => clamp(share, 0, 1) * 100;

/** A part of a whole. `over` is the part past what is usual, in orange. */
export const bar = (
  share: number,
  fill: Fill = "bar",
  {
    over = 0,
    at,
    high = 8,
  }: { over?: number; at?: number; high?: 8 | 12 | 20 } = {},
): TemplateResult =>
  html`<span
    class="relative flex w-full gap-0.5 overflow-hidden rounded-inner bg-track"
    style="height:${high}px"
    aria-hidden="true"
  >
    <span
      class="${FILL[fill]} rounded-inner"
      style="width:${percent(share)}%"
    ></span>
    ${
      over
        ? html`<span
            class="rounded-inner bg-orange"
            style="width:${percent(over)}%"
          ></span>`
        : nothing
    }
    ${
      at === undefined
        ? nothing
        : html`<span
            class="absolute inset-y-0 border-l-2 border-dashed border-ink"
            style="left:${percent(at)}%"
          ></span>`
    }
  </span>`;

/** A thin bar of small squares: one part, or several beside each other. */
export const dots = (parts: { share: number; fill: Fill }[]): TemplateResult =>
  html`<span class="flex h-3 w-full gap-1 overflow-hidden" aria-hidden="true">
    ${parts
      .filter(({ share }) => share > 0)
      .map(
        ({ share, fill }) =>
          html`<span
            class="fib-dots min-w-1.5"
            style="--fib-pixel:${COLOR[fill]};flex:${share} 1 0"
          ></span>`,
      )}
  </span>`;

/** A part of a whole in small squares. */
export const dotBar = (share: number, fill: Fill = "mint"): TemplateResult =>
  dots([
    { share: percent(share), fill },
    { share: 100 - percent(share), fill: "track" },
  ]);

/** Parts of one whole beside each other, solid. */
export const stack = (parts: { share: number; fill: Fill }[]): TemplateResult =>
  html`<span class="flex h-7 w-full gap-0.5" aria-hidden="true">
    ${parts
      .filter(({ share }) => share > 0)
      .map(
        ({ share, fill }) =>
          html`<span
            class="${FILL[fill]} min-w-0.5 rounded-inner"
            style="flex:${share} 1 0"
          ></span>`,
      )}
  </span>`;

/** A whole in blocks of the same size, two rows of twenty. */
export const blocks = (full: number, of: number): TemplateResult =>
  html`<span
    class="grid gap-[3px] [grid-template-columns:repeat(20,minmax(0,1fr))]"
    aria-hidden="true"
  >
    ${Array.from(
      { length: of },
      (_, n) =>
        html`<span
          class="aspect-square rounded-[1px] ${n < full ? "bg-ink" : "bg-track"}"
        ></span>`,
    )}
  </span>`;

/** The SVG path of block `n` of `of`, from the top and clockwise. */
export function blockPath(
  n: number,
  of: number,
  { size, thick, gap }: { size: number; thick: number; gap: number },
): string {
  const point = (r: number, turn: number): string => {
    const at = turn * 2 * Math.PI;
    return `${(size / 2 + r * Math.sin(at)).toFixed(2)} ${(size / 2 - r * Math.cos(at)).toFixed(2)}`;
  };
  const outer = size / 2;
  const inner = outer - thick;
  // The gap is as wide on the inside as on the outside.
  const [o, i] = [outer, inner].map((r) => gap / 2 / (2 * Math.PI * r));
  const [from, to] = [n / of, (n + 1) / of];
  return `M${point(outer, from + o)}A${outer} ${outer} 0 0 1 ${point(outer, to - o)}L${point(inner, to - i)}A${inner} ${inner} 0 0 0 ${point(inner, from + i)}Z`;
}

/** A ring of blocks, each with its color, with something in the middle. */
export const ring = (
  fills: Fill[],
  {
    size,
    thick,
    gap = 2,
    inside = nothing,
  }: { size: number; thick: number; gap?: number; inside?: unknown },
): TemplateResult =>
  html`<div class="relative" style="width:${size}px;height:${size}px">
    <svg
      class="block"
      width=${size}
      height=${size}
      viewBox="0 0 ${size} ${size}"
      aria-hidden="true"
    >
      ${fills.map(
        (fill, n) =>
          svg`<path d=${blockPath(n, fills.length, { size, thick, gap })} style="fill:${COLOR[fill]}"></path>`,
      )}
    </svg>
    <div class="absolute inset-0 flex flex-col items-center justify-center">
      ${inside}
    </div>
  </div>`;

/** One column of a {@link barChart}. */
export interface Column {
  label: string;
  value: number;
  /** The amount above it. */
  text?: string;
  fill?: Fill;
  /** The one it's about: its label is bold. */
  now?: boolean;
}

/** Bars over time, with a dashed line at what is usual or needed. */
export function barChart(
  columns: Column[],
  { limit, high = 96 }: { limit?: number; high?: number } = {},
): TemplateResult {
  const top = Math.max(1, limit ?? 0, ...columns.map((c) => c.value));
  const at = (value: number): number => (Math.max(0, value) / top) * high;
  const text = columns.some((c) => c.text);
  return html`<div class="relative" aria-hidden="true">
    <div
      class="grid gap-2"
      style="grid-template-columns:repeat(${columns.length},minmax(0,1fr))"
    >
      ${columns.map(
        ({ label, value, text: said, fill = "bar2", now }) =>
          html`<div class="grid min-w-0 justify-items-center">
            ${
              text
                ? html`<b
                    class="mb-1 h-[18px] whitespace-nowrap text-[13px] font-semibold leading-[18px] tabular-nums text-ink"
                    >${said}</b
                  >`
                : nothing
            }
            <span class="flex w-full items-end" style="height:${high}px">
              <span
                class="${FILL[fill]} block w-full rounded-t-inner"
                style="height:${Math.max(at(value), 2).toFixed(1)}px"
              ></span>
            </span>
            <span
              class=${cx(
                type.small,
                "mt-1 whitespace-nowrap",
                now ? "font-bold text-ink" : "text-muted",
              )}
              >${label}</span
            >
          </div>`,
      )}
    </div>
    ${
      limit
        ? html`<span
            class="absolute inset-x-0 border-t-2 border-dashed border-ink"
            style="bottom:${(24 + at(limit)).toFixed(1)}px"
          ></span>`
        : nothing
    }
  </div>`;
}

/** What a dashed line in a chart stands for. */
export const legend = (text: string): TemplateResult =>
  html`<p class="${type.small} m-0 flex items-center gap-2 text-muted">
    <span
      class="w-5 border-t-2 border-dashed border-ink"
      aria-hidden="true"
    ></span>
    ${text}
  </p>`;

const WIDTH = 300; // of the drawing; it stretches to its box

/**
 * A line with the area under it, from the paths of `shared/history`.
 * @param limit — the height of a dashed line, from the top
 */
export const lineChart = (
  { line, area }: { line: string; area: string },
  {
    high,
    fill = "mint",
    limit,
  }: { high: number; fill?: "mint" | "ink"; limit?: number },
): TemplateResult =>
  html`<svg
    viewBox="0 0 ${WIDTH} ${high}"
    preserveAspectRatio="none"
    class="block w-full overflow-visible ${fill === "mint" ? "text-mint" : "text-ink"}"
    style="height:${high}px"
    aria-hidden="true"
  >
    <path d=${area} fill="currentColor" opacity=".2"></path>
    <path
      d=${line}
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linejoin="round"
      vector-effect="non-scaling-stroke"
    ></path>
    ${
      limit === undefined
        ? nothing
        : svg`<path d="M0 ${limit}H${WIDTH}" fill="none" style="stroke:var(--color-ink)" stroke-width="2" stroke-dasharray="6 4" vector-effect="non-scaling-stroke"></path>`
    }
  </svg>`;
/** How wide the paths for {@link lineChart} have to be. */
lineChart.width = WIDTH;
