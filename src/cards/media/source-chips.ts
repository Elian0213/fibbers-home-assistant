/* Chips to pick a source or an option, with a last one that shows the rest. */
import { html, type TemplateResult } from "lit";

import { chip, chipRow } from "@/foundation/chip";
import { arrowTo } from "@/foundation/row";
import { type } from "@/foundation/type";
import { t } from "@shared/i18n";

/** A source or app to pick. */
export interface ChipItem {
  name: string;
  source?: string;
  icon?: string;
  /** Image URL, for the source tiles of the remote. */
  picture?: string;
}

interface SourceChipsOptions {
  hl: unknown;
  all: ChipItem[];
  /** The ones to show at first; without it all of them. */
  collapsed: ChipItem[] | null;
  active?: string | null;
  open: boolean;
  onToggle: () => void;
  onSelect: (item: ChipItem) => void;
}

const STEPS: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

// The arrows go from chip to chip. In the remote they would steer the TV otherwise.
function walk(e: KeyboardEvent, close?: () => void): void {
  if (e.key === "Escape") close?.();
  if (!(e.key in STEPS)) return;
  const chips = [...(e.currentTarget as Element).querySelectorAll("button")];
  const at = chips.indexOf(e.target as HTMLButtonElement);
  if (at < 0) return;
  e.preventDefault();
  chips[(at + STEPS[e.key] + chips.length) % chips.length].focus();
}

export function sourceChips({
  hl,
  all,
  collapsed,
  active,
  open,
  onToggle,
  onSelect,
}: SourceChipsOptions): TemplateResult {
  const chips = (open || !collapsed ? all : collapsed).map((item) =>
    chip({
      label: item.name,
      icon: item.icon,
      on: active != null && active === (item.source || item.name),
      onTap: () => onSelect(item),
    }),
  );
  if (collapsed)
    chips.push(
      html`<button
        type="button"
        class="${type.small} inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-line px-4 py-1 font-semibold text-ink2 hover:bg-card2"
        aria-expanded=${open ? "true" : "false"}
        @click=${onToggle}
      >
        ${open ? t(hl, "scene.show_less") : t(hl, "common.show_all", { n: all.length })}
        ${arrowTo(open ? "up" : "down")}
      </button>`,
    );
  return html`<div
    @keydown=${(e: KeyboardEvent) => walk(e, open ? onToggle : undefined)}
  >
    ${chipRow(chips)}
  </div>`;
}
