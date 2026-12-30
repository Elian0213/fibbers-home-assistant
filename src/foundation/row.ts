import { html, nothing, type TemplateResult } from "lit";

import { cx } from "@/foundation/variants";
import "@shared/icon";

import { glyph } from "./glyph";
import { type } from "./type";

/** What a {@link row} shows. */
export interface RowOptions {
  name: unknown;
  /** An icon, or for a person the first letter. */
  icon?: string;
  letter?: string;
  /** Or something else on the left, e.g. a day. */
  lead?: TemplateResult;
  /** The icon is mint: it's on. */
  lit?: boolean;
  /** The icon does something of its own, e.g. switch the lamp. */
  onIcon?: () => void;
  /** Or another color, as a class. */
  tone?: string;
  second?: unknown;
  /** The second line and the arrow are as bright as the name. */
  bright?: boolean;
  /** The second line in orange: it's late. The value stays. */
  attention?: boolean;
  /** The word for offline, or what is wrong. In orange; it replaces the second line and the value. */
  offline?: string;
  /** On the right: a number, or a word when it's `quiet`. */
  value?: unknown;
  quiet?: boolean;
  /** On the right, a switch or a button of its own. The name opens the window then. */
  control?: TemplateResult;
  /** Under the lines, e.g. a bar. */
  below?: TemplateResult;
  /** The row opens something: it's a button then, with an arrow. */
  onOpen?: () => void;
  /** False: no arrow, although it opens something. For a tile that is one button. */
  arrow?: boolean;
}

const lead = (o: RowOptions): unknown => {
  if (o.lead) return o.lead;
  const tone = o.tone ?? (o.lit ? "text-mint" : "text-muted");
  if (o.letter)
    return html`<span
      class="${type.name} flex size-10 flex-none items-center justify-center rounded-box bg-mintbg text-mint"
      aria-hidden="true"
      >${o.letter}</span
    >`;
  if (!o.icon) return nothing;
  const image = html`<fib-icon
    class="size-[26px] flex-none [--mdc-icon-size:26px] ${tone}"
    icon=${o.icon}
  ></fib-icon>`;
  return o.onIcon
    ? html`<button
        type="button"
        class="-m-[9px] flex size-[44px] flex-none cursor-pointer items-center justify-center rounded-box"
        aria-label=${String(o.name)}
        @click=${o.onIcon}
      >
        ${image}
      </button>`
    : image;
};

/** The arrow of a row that opens something. */
export const arrow = html`<span class="flex flex-none text-muted"
  >${glyph("right", 18)}</span
>`;

/** The arrow up or down, e.g. of a list that folds out. */
export const arrowTo = (way: "up" | "down"): TemplateResult =>
  html`<span class="flex flex-none text-muted">${glyph(way, 18)}</span>`;

const WORDS = "hyphens-auto [overflow-wrap:anywhere]";

/** A row, at least 68 px high. Names wrap, they are never cut off. */
export function line(options: RowOptions): TemplateResult {
  const { name, second, offline, value, quiet, below, onOpen } = options;
  const control = offline ? undefined : options.control;
  let tone = options.bright ? "text-ink" : "text-muted";
  if (offline || options.attention) tone = "text-orange";
  const inner = html`${options.onIcon ? nothing : lead(options)}
    <span class="min-w-0 flex-1">
      <span class="${type.name} ${WORDS} block text-ink">${name}</span>
      ${
        offline || second
          ? html`<span class="${type.small} ${WORDS} block ${tone}"
              >${offline || second}</span
            >`
          : nothing
      }
      ${below ?? nothing}
    </span>
    ${
      value != null && value !== "" && !offline
        ? html`<b
            class=${cx(
              type.body,
              "flex-none whitespace-nowrap font-bold tabular-nums",
              quiet ? "text-muted" : "text-ink",
            )}
            >${value}</b
          >`
        : nothing
    }
    ${
      onOpen && !control && options.arrow !== false
        ? html`<span
            class="flex flex-none ${options.bright ? "text-ink" : "text-muted"}"
            >${glyph("right", 18)}</span
          >`
        : nothing
    }`;
  // A day or a mark is larger than an icon, and has less around it.
  const part = cx(
    "flex min-w-0 flex-1 items-center py-2 text-left",
    options.lead ? "min-h-16 gap-3" : "min-h-[68px] gap-3.5",
  );
  return html`<div class="flex items-center gap-3.5">
    ${options.onIcon ? lead(options) : nothing}
    ${
      onOpen
        ? html`<button
            type="button"
            class="${part} cursor-pointer rounded-box"
            @click=${onOpen}
          >
            ${inner}
          </button>`
        : html`<div class=${part}>${inner}</div>`
    }
    ${control ?? nothing}
  </div>`;
}

/** The surface of a card, with an orange edge when it needs you: 2 px, or 1 when it only asks. */
export const surface = (
  content: unknown,
  { look, cls = "px-3" }: { look?: "attention" | "asks"; cls?: string } = {},
): TemplateResult =>
  html`<div
    class=${cx("rounded-box bg-card", look === "attention" && "outline-2 -outline-offset-2 outline-orange", look === "asks" && "outline -outline-offset-1 outline-orange", cls)}
  >
    ${content}
  </div>`;

/** The surface of a tile, with rows or anything else in it. */
export const tile = (
  content: unknown,
  { cls = "", list = false }: { cls?: string; list?: boolean } = {},
): TemplateResult =>
  list
    ? html`<ul class="rounded-box bg-card px-3 ${cls}">
        ${content}
      </ul>`
    : surface(content, { cls: `px-3 ${cls}` });

/** The same in a list, with a line above it. */
export const row = (options: RowOptions): TemplateResult =>
  html`<li class="border-t border-line first:border-t-0">${line(options)}</li>`;

/** Rows in one card. */
export const rows = (found: RowOptions[]): TemplateResult =>
  tile(found.map(row), { list: true });
