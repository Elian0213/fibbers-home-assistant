/* ================================================================== *
 * fibbers-money-health — "how are we doing?" from fibbers-bridge's
 * `sensor.household_money_health`: a verdict pill (good, almost, attention),
 * the signals behind it as ✓ / ! rows, and the advice, numbered by impact,
 * under "What could be better". Every line is a translation key with params
 * from the sensor (money-health-model.ts, sensor-text.ts).
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { sectionLabel } from "@shared/shells";
import { cx } from "@shared/variants";
import type { HassEntity, LovelaceCardEditor } from "@/types/home-assistant";

import { heading, toneChip } from "./money-card";
import {
  readHealth,
  VERDICT_TONE,
  type Signal,
  type SignalLevel,
} from "./money-health-model";
import { SensorCard, type SensorCardConfig } from "./sensor-card";
import { sensorText } from "./sensor-text";

const PREFIX = "money.health";

const SCHEMA = [
  { name: "entity", selector: { entity: { domain: "sensor" } } },
  { name: "title", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
];

// The mark of a signal row: a tick when fine, an exclamation mark otherwise.
const MARK: Record<SignalLevel, { glyph: string; cls: string }> = {
  ok: { glyph: "✓", cls: "bg-accentbg text-accent" },
  warn: { glyph: "!", cls: "bg-amberbg text-amber" },
  bad: { glyph: "!", cls: "bg-redbg text-red" },
};

const badge = (text: string, cls: string): TemplateResult =>
  html`<span
    class="${cx(
      "flex h-6 w-6 flex-none items-center justify-center rounded-full text-[12px] font-semibold",
      cls,
    )}"
    aria-hidden="true"
    >${text}</span
  >`;

/** The verdict, the signals behind it and what could be better. */
@customElement("fibbers-money-health")
export class FibbersMoneyHealth extends SensorCard {
  protected readonly defaultEntity = "sensor.household_money_health";

  protected readonly defaultIcon = "solar:graph-up-bold-duotone";

  protected readonly titleKey = `${PREFIX}.title`;

  static getStubConfig(): SensorCardConfig {
    return { type: "custom:fibbers-money-health" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  private _signal(s: Signal): TemplateResult {
    const mark = MARK[s.level];
    return html`<li class="flex min-h-9 items-center gap-2.5 text-[13px]">
      ${badge(mark.glyph, mark.cls)}
      <span class="min-w-0 flex-1 text-ink"
        >${sensorText(this.hass, `${PREFIX}.signal`, s.key, s.params)}</span
      >
    </li>`;
  }

  /** The verdict pill in the heading, then the signals and the advice. */
  protected content(st: HassEntity): TemplateResult {
    const hl = this.hass;
    const m = readHealth(st.state, st.attributes);
    const pill = m.verdict
      ? toneChip(
          VERDICT_TONE[m.verdict],
          t(hl, `${PREFIX}.verdict.${m.verdict}`),
        )
      : nothing;
    return html`${heading(
      this.config.icon || this.defaultIcon,
      this.cardTitle(),
      pill,
    )}
    ${
      m.signals.length
        ? html`<ul class="m-0 grid list-none gap-1 p-0">
            ${m.signals.map((s) => this._signal(s))}
          </ul>`
        : nothing
    }
    ${
      m.advice.length
        ? html`<div class="grid gap-2 border-t border-line pt-3">
            ${sectionLabel(t(hl, `${PREFIX}.better`))}
            <ol class="m-0 grid list-none gap-1 p-0">
              ${m.advice.map(
                (a, i) =>
                  html`<li
                    class="flex min-h-9 items-center gap-2.5 text-[13px] text-ink"
                  >
                    ${badge(String(i + 1), "bg-card2 text-ink2")}
                    <span class="min-w-0 flex-1"
                      >${sensorText(hl, `${PREFIX}.advice`, a.key, a.params)}</span
                    >
                  </li>`,
              )}
            </ol>
          </div>`
        : nothing
    }`;
  }
}
