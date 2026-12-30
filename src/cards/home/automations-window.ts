/* The automations in a window: what is off first, then per category of Home Assistant. */
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerElement } from "@core/register";
import { button } from "@/foundation/button";
import { line } from "@/foundation/row";
import { status } from "@/foundation/status";
import { entityToggles, onOff } from "@/foundation/switch";
import { type } from "@/foundation/type";
import { openBody, WindowBody } from "@/foundation/window-body";
import { langOf, t } from "@shared/i18n";
import { timeOfDay } from "@shared/time";
import { friendlyName } from "@shared/util";
import type { HassEntity, HomeAssistant } from "@/types/home-assistant";

const STEP = 25;

/** Every automation, by name. */
const automations = (hass: HomeAssistant | undefined): HassEntity[] =>
  Object.values(hass?.states ?? {})
    .filter((st) => st.entity_id.startsWith("automation."))
    .sort((a, b) => friendlyName(a).localeCompare(friendlyName(b)));

const isOff = (st: HassEntity): boolean => st.state === "off";

/** How many there are, and how many of them are off. */
export const automationCount = (
  hass: HomeAssistant | undefined,
): { all: number; off: number } => {
  const all = automations(hass);
  return { all: all.length, off: all.filter(isOff).length };
};

/** "4 minutes ago", "today 07:15" or "2 March". */
function when(hl: unknown, then: Date): string {
  const lang = langOf(hl);
  const now = new Date();
  const minutes = Math.round((now.getTime() - then.getTime()) / 6e4);
  const relative = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  if (minutes >= 0 && minutes < 60) return relative.format(-minutes, "minute");
  if (then.toDateString() === now.toDateString())
    return `${relative.format(0, "day")} ${timeOfDay(hl, then)}`;
  return then.toLocaleDateString(lang, {
    day: "numeric",
    month: "long",
    ...(then.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

function lastRan(hl: unknown, st: HassEntity): string {
  const then = new Date(st.attributes.last_triggered ?? NaN);
  return Number.isNaN(then.getTime())
    ? t(hl, "automation.never")
    : t(hl, "automation.last_ran", { when: when(hl, then) });
}

interface Section {
  title: string;
  found: HassEntity[];
}

@registerElement("fibbers-automations")
export class FibbersAutomations extends WindowBody {
  /** The category of each automation that has one; nothing while it loads. */
  @state() private _categories?: Map<string, string>;

  @state() private _failed = false;

  @state() private _shown = STEP;

  // What was off when the window opened, so a row stays where it is when it's switched.
  private _off = new Set<string>();

  private _toggles = entityToggles(this);

  connectedCallback(): void {
    super.connectedCallback();
    if (!this._categories) this._load();
  }

  private async _load(): Promise<void> {
    const { hass } = this;
    const all = automations(hass);
    this._off = new Set(all.filter(isOff).map((st) => st.entity_id));
    this._failed = false;
    if (!hass || !all.length) return;
    try {
      const [categories, entries] = await Promise.all([
        hass.callWS<{ category_id: string; name: string }[]>({
          type: "config/category_registry/list",
          scope: "automation",
        }),
        hass.callWS<
          Record<string, { categories?: Record<string, string> } | null>
        >({
          type: "config/entity_registry/get_entries",
          entity_ids: all.map((st) => st.entity_id),
        }),
      ]);
      const names = new Map(categories.map((c) => [c.category_id, c.name]));
      const found = new Map<string, string>();
      Object.entries(entries).forEach(([id, entry]) => {
        const name = names.get(entry?.categories?.automation ?? "");
        if (name) found.set(id, name);
      });
      this._categories = found;
    } catch (_) {
      this._failed = true;
    }
  }

  private _sections(categories: Map<string, string>): Section[] {
    const hl = this.hass;
    const all = automations(hl);
    const off = all.filter((st) => this._off.has(st.entity_id));
    const groups = new Map<string, HassEntity[]>();
    all
      .filter((st) => !this._off.has(st.entity_id))
      .forEach((st) => {
        const name = categories.get(st.entity_id) ?? "";
        groups.set(name, [...(groups.get(name) ?? []), st]);
      });
    const named = [...groups.keys()]
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
    let others = "";
    if (named.length) others = t(hl, "automation.other");
    else if (off.length) others = t(hl, "automation.on");
    return [
      { title: t(hl, "automation.off"), found: off },
      ...named.map((title) => ({ title, found: groups.get(title)! })),
      { title: others, found: groups.get("") ?? [] },
    ].filter((section) => section.found.length);
  }

  private _row(st: HassEntity): TemplateResult {
    const hl = this.hass;
    const name = friendlyName(st);
    return html`<li class="border-t border-line">
      ${line({
        name,
        second: lastRan(hl, st),
        offline:
          st.state === "unavailable" ? t(hl, "common.offline") : undefined,
        control: onOff(this._toggles(st.entity_id, name)),
      })}
    </li>`;
  }

  protected content(): unknown {
    const hl = this.hass;
    if (!automations(hl).length)
      return status(hl, {
        kind: "empty",
        title: t(hl, "automation.none"),
        within: true,
      });
    if (this._failed)
      return status(hl, {
        kind: "error",
        title: t(hl, "automation.failed"),
        action: { run: () => this._load() },
        within: true,
      });
    if (!this._categories) return status(hl, { kind: "loading", within: true });
    let left = this._shown;
    return html`<div class="grid grid-cols-1 gap-4">
      ${this._sections(this._categories).map(({ title, found }) => {
        const rows = found.slice(0, left);
        left -= rows.length;
        if (!rows.length) return nothing;
        return html`<section>
          ${
            title
              ? html`<h3 class="${type.small} m-0 pb-2 font-semibold text-ink">
                  ${title}
                </h3>`
              : nothing
          }
          <ul class="m-0 list-none p-0">
            ${rows.map((st) => this._row(st))}
          </ul>
        </section>`;
      })}
    </div>`;
  }

  protected footer(): unknown {
    const more = automations(this.hass).length - this._shown;
    if (more <= 0 || this._failed || !this._categories) return null;
    return button(
      t(this.hass, "common.show_more", { n: Math.min(STEP, more) }),
      () => {
        this._shown += STEP;
      },
    );
  }
}

/** Open the window with every automation and its switch. */
export function openAutomations(hass: HomeAssistant): void {
  openBody(
    "fibbers-automations",
    {},
    {
      heading: (now) =>
        t(now, "automation.count", { count: automationCount(now).all }),
      line: (now) => {
        const { off } = automationCount(now);
        return off ? t(now, "automation.off_count", { count: off }) : undefined;
      },
      hass,
    },
  );
}
