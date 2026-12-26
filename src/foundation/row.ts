import { html, nothing, type TemplateResult } from "lit";

import { cssUrl } from "@shared/util";
import { cx } from "@/foundation/variants";
import "@shared/icon";

import { type } from "./type";

/** What a {@link row} shows. */
export interface RowOptions {
  name: string;
  /** An icon, or for a person the first letter. */
  icon?: string;
  letter?: string;
  /** Or a picture, as an address. */
  picture?: string;
  /** The icon in the accent color: it's on. */
  lit?: boolean;
  /** The icon does something of its own, e.g. switch the lamp. */
  onIcon?: () => void;
  second?: string;
  /** The word for offline. It replaces the second line, the value and the control. */
  offline?: string;
  /** On the right, e.g. a number. */
  value?: string;
  /** The value in the small size: a word, not a figure. */
  quiet?: boolean;
  /** False: no arrow, although it opens something. For a tile that is one button. */
  arrow?: boolean;
  /** On the right, a switch or a button of its own. */
  control?: TemplateResult;
  /** The row opens something: it's a button then, with an arrow. */
  onOpen?: () => void;
}

const lead = ({
  name,
  icon,
  letter,
  picture,
  lit,
  onIcon,
}: RowOptions): unknown => {
  const box = "flex h-[44px] w-[44px] flex-none items-center justify-center";
  if (letter)
    return html`<span
      class="${box} ${type.body} rounded-full bg-accentbg font-bold text-accenttx"
      aria-hidden="true"
      >${letter}</span
    >`;
  if (picture)
    return html`<span
      class="${box} rounded-[14px] bg-card2 bg-cover bg-center"
      style="background-image:${cssUrl(picture)}"
    ></span>`;
  if (!icon) return nothing;
  const look = cx(
    box,
    "rounded-[14px]",
    lit ? "bg-accentbg text-accent" : "bg-card2 text-ink2",
  );
  const image = html`<fib-icon
    class="h-[24px] w-[24px] [--mdc-icon-size:24px]"
    icon=${icon}
  ></fib-icon>`;
  return onIcon
    ? html`<button
        type="button"
        class="${look} cursor-pointer transition-transform active:scale-90"
        aria-label=${name}
        @click=${onIcon}
      >
        ${image}
      </button>`
    : html`<span class=${look}>${image}</span>`;
};

// The arrow of the icon set is a filled wedge, too faint at this size.
export const arrow = html`<svg
  class="h-[18px] w-[18px] flex-none text-ink2"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.5"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d="m9 5 7 7-7 7" />
</svg>`;

/** The arrow up or down, e.g. of a list that folds out. */
export const arrowTo = (way: "up" | "down"): TemplateResult =>
  html`<span
    class="flex flex-none transition-transform ${way === "up" ? "-rotate-90" : "rotate-90"}"
    >${arrow}</span
  >`;

/**
 * A row, at least 68 px high. Names wrap, they are never cut off. With `onOpen` and a `control` the
 * arrow is next to the name: that part opens, the control does its own thing.
 */
export function line(options: RowOptions): TemplateResult {
  const { name, second, offline, value, quiet, onOpen, onIcon } = options;
  const pointer = options.arrow === false ? nothing : arrow;
  const control = offline ? undefined : options.control;
  const inner = html`${onIcon ? nothing : lead(options)}
    <span class="min-w-0 flex-1">
      <span class="flex items-center gap-1">
        <span
          class="${type.name} min-w-0 text-ink hyphens-auto [overflow-wrap:anywhere]"
          >${name}</span
        >${onOpen && control ? pointer : nothing}
      </span>
      ${
        offline || second
          ? html`<span
              class=${cx(
                "block hyphens-auto [overflow-wrap:anywhere]",
                type.small,
                offline ? "font-semibold text-amber" : "text-ink2",
              )}
              >${offline || second}</span
            >`
          : nothing
      }
    </span>
    ${
      value && !offline
        ? html`<span
            class=${cx(
              "flex-none tabular-nums",
              quiet ? `${type.small} text-ink2` : `${type.heading} text-ink`,
            )}
            >${value}</span
          >`
        : nothing
    }
    ${onOpen && !control ? pointer : nothing}`;
  const part =
    "flex min-h-[68px] min-w-0 flex-1 items-center gap-3 py-2 text-left";
  return html`<div class="flex items-center gap-3">
    ${onIcon ? lead(options) : nothing}
    ${
      onOpen
        ? html`<button
            type="button"
            class="${part} cursor-pointer rounded-[10px]"
            @click=${onOpen}
          >
            ${inner}
          </button>`
        : html`<div class=${part}>${inner}</div>`
    }
    ${control ?? nothing}
  </div>`;
}

/** The surface of a tile, with rows or anything else in it. */
export const tile = (
  content: unknown,
  { cls = "", list = false }: { cls?: string; list?: boolean } = {},
): TemplateResult => {
  const look = cx("rounded-[20px] border border-line bg-card px-4 py-1", cls);
  return list
    ? html`<ul class=${look}>
        ${content}
      </ul>`
    : html`<div class=${look}>${content}</div>`;
};

/** The same in a list, with a line above it. */
export const row = (options: RowOptions): TemplateResult =>
  html`<li class="border-t border-line first:border-t-0">${line(options)}</li>`;

/** Rows in one card. */
export const rows = (found: RowOptions[]): TemplateResult =>
  tile(found.map(row), { list: true });
