/* The title of a page or of a part of it, with one short fact on the right.
 *
 *   type: custom:fibbers-title
 *   title: Lights
 *   entity: light.all_lights     # "3 of 6 on"; of anything else its state
 *   back: /home/lights           # a button back, to here when there is no page before
 *
 *   variant: part                # of a part of a page
 *   variant: home                # the time of day, and who is home
 *   page: today                  # a finance page: today, plan, past or accounts */
import { css, html, nothing, type TemplateResult } from "lit";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { inEditor } from "@core/in-editor";
import { bar } from "@core/nav-state";
import { goBack, nav, previous, startNav, stopNav } from "@core/nav-stack";
import { button } from "@/foundation/button";
import { glyph } from "@/foundation/glyph";
import { missing } from "@/foundation/status";
import { type } from "@/foundation/type";
import {
  FINANCE_PAGES,
  type FinancePage,
  pageEntities,
  pageFact,
} from "@cards/finance/lib/page-fact";
import { releasePage, spacePage } from "@cards/finance/lib/page-spacing";
import { lampsNow, lampsOf } from "@cards/lights/room-window";
import { t } from "@shared/i18n";
import { fmtState, norm } from "@shared/util";
import type {
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";

import { HomeCard } from "./home-card";
import { greeting, whoIsHome } from "./title-texts";

const VARIANTS = ["part", "home"] as const;

interface TitleConfig extends LovelaceCardConfig {
  title?: string;
  entity?: string;
  back?: string;
  /** Without it the title of a page. */
  variant?: (typeof VARIANTS)[number];
  page?: FinancePage;
  /** Who can be home; without it every person. */
  people?: string[];
  /** The person whose name is in the greeting. */
  name_from?: string;
}

const choose = (options: readonly string[]) => ({
  select: { options: [...options], mode: "dropdown" },
});
const SCHEMA = [
  { name: "title", selector: { text: {} } },
  { name: "variant", selector: choose(VARIANTS) },
  { name: "entity", selector: { entity: {} } },
  { name: "back", selector: { navigation: {} } },
  { name: "page", selector: choose(FINANCE_PAGES) },
  {
    name: "people",
    selector: { entity: { domain: "person", multiple: true } },
  },
  { name: "name_from", selector: { entity: { domain: "person" } } },
];

@registerCard(
  "fibbers-title",
  "Fibbers Title",
  "The title of a page or a part of it, with one short fact beside it.",
  { docs: "cards-home-title" },
)
export class FibbersTitle extends HomeCard<TitleConfig> {
  static styles = [
    ...HomeCard.styles,
    css`
      /* Under another card in its section: as far from it as a new section is. */
      :host([follows]) {
        padding-top: calc(
          var(--ha-view-sections-row-gap, 24px) - var(
              --ha-section-grid-row-gap,
              8px
            )
        );
      }
    `,
  ];

  private _tracks = false;

  /** The finance page it spaced, to undo the same. */
  private _spaced?: FinancePage;

  static getStubConfig(): TitleConfig {
    return { type: "custom:fibbers-title", title: "Lights" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  protected problem({ title, variant, page }: TitleConfig): string | undefined {
    if (variant && !VARIANTS.includes(variant))
      return `variant must be ${VARIANTS.join(" or ")}`;
    if (page && !FINANCE_PAGES.includes(page))
      return `page must be ${FINANCE_PAGES.join(", ")}`;
    return title || page || variant === "home"
      ? undefined
      : "title is required";
  }

  setConfig(config: TitleConfig): void {
    super.setConfig(config);
    if (this.isConnected) this._space(config.page);
  }

  protected watched(): string[] {
    const { hass } = this;
    const { entity, page, variant } = this.config;
    if (page) return pageEntities(hass);
    if (variant === "home") return this._people();
    return [...(entity ? [entity] : []), ...lampsOf(hass, [entity])];
  }

  connectedCallback(): void {
    super.connectedCallback();
    this._space(this.config?.page);
    // The way back has to be known without a menu bar too, not from inside the editor.
    this._tracks = !inEditor(this);
    if (this._tracks) startNav();
    nav.listeners.add(this._moved);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._space(undefined);
    nav.listeners.delete(this._moved);
    if (this._tracks) stopNav();
    this._tracks = false;
  }

  private _moved = (): void => this.requestUpdate();

  private _space(page?: FinancePage): void {
    if (page === this._spaced) return;
    if (page) spacePage(page);
    if (this._spaced) releasePage(this._spaced);
    this._spaced = page;
  }

  // In a sections view the card is in a cell of its section. The title of a page is no card above it.
  protected updated(): void {
    const isPart = this.config.variant === "part";
    const cell = this.closest(".card") ?? this;
    const before = cell.previousElementSibling;
    const inSection =
      cell !== this || !!this.parentElement?.classList.contains("section");
    this.toggleAttribute("page", !isPart);
    this.toggleAttribute(
      "follows",
      isPart &&
        inSection &&
        !!before &&
        !before.matches("[page]") &&
        !before.querySelector("fibbers-title[page]"),
    );
  }

  private _people(): string[] {
    return (
      this.config.people ??
      Object.keys(this.hass?.states ?? {})
        .filter((id) => id.startsWith("person."))
        .sort()
    );
  }

  private _fact(): string {
    const { hass } = this;
    const { entity, page, variant } = this.config;
    if (page) return pageFact(hass, page);
    if (variant === "home") return whoIsHome(hass, this._people());
    const st = entity ? hass?.states[entity] : undefined;
    if (!st) return "";
    if (!entity!.startsWith("light.")) return fmtState(hass, st);
    const lamps = lampsOf(hass, [entity]);
    const { on } = lampsNow(hass, lamps);
    return t(hass, "room.state_count", { on, total: lamps.length });
  }

  private _back(fallback: string): TemplateResult {
    const from = norm(previous() ?? fallback);
    const name = this._tabName(from);
    return button(glyph("left", 28), () => goBack(fallback), {
      name: name
        ? t(this.hass, "back.back_to", { name })
        : t(this.hass, "back.back"),
      cls: "size-12 flex-none px-0",
    });
  }

  /** What the menu bar calls this page. */
  private _tabName(path: string): string | undefined {
    return bar.config?.tabs?.find((tab) => tab.path && norm(tab.path) === path)
      ?.name;
  }

  protected content(): TemplateResult {
    const { hass } = this;
    const { title, back, entity, page, variant, people } = this.config;
    const wrong =
      hass && [entity, ...(people ?? [])].find((id) => id && !hass.states[id]);
    if (wrong)
      return missing(
        hass,
        wrong,
        wrong === entity ? "entity" : "people",
        title,
      );
    let words = title;
    if (!words && page) words = t(hass, `money.page.title.${page}`);
    if (!words) words = greeting(hass, this.config.name_from);
    if (variant === "part")
      return html`<h2
        class="${type.heading} m-0 px-1 text-ink [overflow-wrap:anywhere]"
      >
        ${words}
      </h2>`;
    const fact = this._fact();
    return html`<div
      class="flex min-h-9 items-center gap-3 ${back ? "" : "px-1"}"
    >
      ${back ? this._back(back) : nothing}
      <div
        class="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3"
      >
        <h1 class="${type.title} m-0 text-ink [overflow-wrap:anywhere]">
          ${words}
        </h1>
        ${
          fact
            ? html`<span
                class="${type.small} tabular-nums text-muted [overflow-wrap:anywhere]"
                >${fact}</span
              >`
            : nothing
        }
      </div>
    </div>`;
  }
}
