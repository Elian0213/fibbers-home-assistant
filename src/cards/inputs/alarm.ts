/* The wake-up alarm as one tile: time, next occurrence, fade start, light + radio
 * summaries, last-run status, and a master on/off toggle. `variant: compact` is one row
 * with the switch. Tapping anywhere but the switch opens the Alarm window. Reads/writes
 * only the existing input_* helpers. */
import { LitElement, html, css, type TemplateResult } from "lit";
import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { property, state } from "lit/decorators.js";

import { arrow, line, tile } from "@/foundation/row";
import { missing } from "@/foundation/states";
import { entityToggles, onOff } from "@/foundation/switch";
import { type } from "@/foundation/type";
import { updateWindow } from "@/foundation/window";
import { inEditor } from "@core/in-editor";
import { t, langOf } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { isUnavail, pickEntity } from "@shared/util";
import { cx } from "@shared/variants";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import {
  alarmTexts,
  assertAlarmConfig,
  type AlarmConfig,
} from "@cards/inputs/alarm-config";
import { openAlarm } from "@cards/inputs/alarm-sheet";
import { hhmm, weekdayShort } from "@shared/time";
import { dayModeToWeekdays, nextAlarm } from "./next-occurrence";
import "@shared/icon";

const EDITOR_SCHEMA = [
  { name: "name", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  {
    name: "variant",
    selector: {
      select: {
        mode: "dropdown",
        options: [{ value: "compact", label: "Compact" }],
      },
    },
  },
  {
    name: "time",
    required: true,
    selector: { entity: { domain: "input_datetime" } },
  },
  { name: "enable", selector: { entity: { domain: "input_boolean" } } },
  { name: "days", selector: { entity: { domain: "input_select" } } },
  {
    type: "expandable",
    name: "",
    title: "Wake light",
    schema: [
      {
        name: "light_enable",
        selector: { entity: { domain: "input_boolean" } },
      },
      {
        name: "lights",
        selector: { entity: { domain: "light", multiple: true } },
      },
      { name: "lights_label", selector: { label: {} } },
      {
        name: "light_start",
        selector: { entity: { domain: "input_datetime" } },
      },
      { name: "duration", selector: { entity: { domain: "input_number" } } },
      { name: "brightness", selector: { entity: { domain: "input_number" } } },
    ],
  },
  {
    type: "expandable",
    name: "",
    title: "Wake radio",
    schema: [
      {
        name: "radio_enable",
        selector: { entity: { domain: "input_boolean" } },
      },
      { name: "station", selector: { entity: { domain: "input_select" } } },
      { name: "volume", selector: { entity: { domain: "input_number" } } },
    ],
  },
  {
    name: "status",
    selector: { entity: { domain: ["input_text", "sensor"] } },
  },
  { name: "config_path", selector: { text: {} } },
];

/** The HA entity registry, narrowed to the labels we read for `lights_label`. */
interface HassWithEntities {
  entities?: Record<string, { labels?: string[] }>;
}

/**
 * fibbers-alarm — the whole wake-up alarm on one tile, with a master toggle and a
 * tap-through to the settings sheet.
 */
@registerCard(
  "fibbers-alarm",
  "Fibbers Alarm",
  "Wake-up alarm on one tile — time, days, light + radio — with a settings sheet.",
)
export class FibbersAlarm extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: AlarmConfig;

  private _toggles = entityToggles(this);

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
        container-type: inline-size;
      }
    `,
  ];

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  static getStubConfig(
    _hass: HomeAssistant,
    entities: string[],
    entitiesFallback: string[],
  ): AlarmConfig {
    return {
      type: "custom:fibbers-alarm",
      name: "Alarm",
      icon: "solar:alarm-bold-duotone",
      time: pickEntity(
        "input_datetime",
        entities,
        entitiesFallback,
        "input_datetime.example",
      ),
      enable: pickEntity(
        "input_boolean",
        entities,
        entitiesFallback,
        "input_boolean.example",
      ),
    };
  }

  /** Validate + store the config (throws on missing `time` / lights conflict). */
  setConfig(config: AlarmConfig): void {
    assertAlarmConfig(config, "fibbers-alarm");
    this.config = config;
  }

  /** Its window has to hear of the new states, also on a page without the menu bar. */
  updated(): void {
    if (this.hass) updateWindow(this.hass);
  }

  // --- entity helpers ----------------------------------------------------------

  private _st(id: string | undefined): HassEntity | null {
    return id && this.hass ? this.hass.states[id] : null;
  }

  private get _lang(): string {
    return langOf(this.hass);
  }

  // Wake lights: explicit `lights`, else resolved from `lights_label` via the
  // entity registry. null = undeterminable (label given but the registry/labels
  // aren't exposed) — the caller must not raise a false "no lamp" warning then.
  private _wakeLights(): string[] | null {
    const cfg = this.config;
    if (Array.isArray(cfg.lights)) return cfg.lights;
    if (!cfg.lights_label) return null;
    const label = cfg.lights_label;
    const reg = this.hass as unknown as HassWithEntities | undefined;
    const ents = reg && reg.entities;
    if (!ents) return null; // labels not exposed on this HA — can't tell
    return Object.keys(ents).filter((id) => {
      const { labels } = ents[id];
      return (
        id.startsWith("light.") &&
        Array.isArray(labels) &&
        labels.includes(label)
      );
    });
  }

  // The one state that makes the alarm silently fail: a configured wake-light set
  // that resolves to nothing, or one whose lamps are all unreachable.
  private _noReachableLight(): boolean {
    const ids = this._wakeLights();
    if (ids == null) return false; // undeterminable → don't cry wolf
    if (ids.length === 0) return !!this.config.lights_label;
    return ids.every((id) => isUnavail(this._st(id)));
  }

  private _open(): void {
    if (!this.hass || inEditor(this)) return;
    openAlarm(this.hass, this.config);
  }

  // --- derived copy ------------------------------------------------------------

  // "vandaag" / "morgen" / a short weekday, or "Uit" when the alarm is disarmed.
  private _nextText(on: boolean): string {
    const hl = this.hass;
    if (!on) return t(hl, "alarm.off");
    const time = hhmm(this._st(this.config.time)?.state);
    const daysSt = this._st(this.config.days);
    const na = nextAlarm(
      new Date(),
      time,
      dayModeToWeekdays(daysSt ? daysSt.state : null),
    );
    if (na.when === "today") return t(hl, "alarm.today");
    if (na.when === "tomorrow") return t(hl, "alarm.tomorrow");
    if (na.when === "later" && na.date)
      return weekdayShort(na.date, this._lang);
    return "—";
  }

  // "20 min → 100%" from duration + brightness (either alone is fine), or "".
  private _lightSummary(): string {
    const dur = Number(this._st(this.config.duration)?.state);
    const bri = Number(this._st(this.config.brightness)?.state);
    const parts: string[] = [];
    if (Number.isFinite(dur)) parts.push(`${dur} min`);
    if (Number.isFinite(bri)) parts.push(`→ ${bri}%`);
    return parts.join(" ");
  }

  // "IE · SPIN 1038 · 15%" / "Radio uit" / "" (no radio entities configured).
  private _radioSummary(): { text: string; off: boolean } | null {
    const cfg = this.config;
    if (!cfg.radio_enable && !cfg.station && !cfg.volume) return null;
    const on = cfg.radio_enable
      ? this._st(cfg.radio_enable)?.state === "on"
      : true;
    if (!on)
      return {
        text: t(this.hass, "alarm.radio_off"),
        off: true,
      };
    const parts: string[] = [];
    const station = this._st(cfg.station)?.state;
    if (station && !isUnavail(this._st(cfg.station))) parts.push(station);
    const vol = Number(this._st(cfg.volume)?.state);
    if (Number.isFinite(vol)) parts.push(`${vol}%`);
    return { text: parts.join(" · "), off: false };
  }

  // --- render ------------------------------------------------------------------

  // One line of what happens, with its icon.
  private _bit(icon: string, text: string, tone = "text-ink2"): TemplateResult {
    return html`<span class="flex items-center gap-1.5 ${tone}">
      <fib-icon
        class="h-[18px] w-[18px] flex-none [--mdc-icon-size:18px]"
        icon=${icon}
      ></fib-icon>
      ${text}
    </span>`;
  }

  // The light slot: a warning when no wake lamp is reachable, else the fade
  // summary, else nothing.
  private _renderLightBit(
    hl: unknown,
    noLight: boolean,
    light: string,
  ): TemplateResult | string {
    if (noLight)
      return this._bit(
        "solar:danger-triangle-bold-duotone",
        t(hl, "alarm.no_light"),
        "font-semibold text-amber",
      );
    return light && this._bit("solar:sunrise-bold-duotone", light);
  }

  // One row: the name with the time, what it does next, and the switch.
  private _renderCompact(): TemplateResult {
    const cfg = this.config;
    const hl = this.hass;
    const name = cfg.name || t(hl, "alarm.title");
    const wrong = (["time", "enable"] as const).find(
      (option) => cfg[option] && !this._st(cfg[option]),
    );
    if (wrong) return missing(hl, cfg[wrong]!, wrong, name);
    const { on, time, second } = alarmTexts(hl, cfg);
    return tile(
      line({
        name: time ? `${name} ${time}` : name,
        icon: cfg.icon || "solar:alarm-bold-duotone",
        lit: on && !!time,
        second,
        offline: time ? undefined : t(hl, "common.not_available"),
        onOpen: () => this._open(),
        arrow: false,
        control: cfg.enable
          ? onOff(this._toggles(cfg.enable, name))
          : undefined,
      }),
    );
  }

  /** Draw the tile: header + toggle, big time + day mode, next-occurrence,
   * light/radio summaries and the status line. Tap-through opens the window. */
  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    if (cfg.variant === "compact") return this._renderCompact();
    const hl = this.hass;
    const enSt = this._st(cfg.enable);
    const on = enSt ? enSt.state === "on" : true;
    const name = cfg.name || t(hl, "alarm.title");
    const icon = cfg.icon || "solar:alarm-bold-duotone";
    const time = hhmm(this._st(cfg.time)?.state) || "—";
    const daysSt = this._st(cfg.days);
    const dayMode = daysSt ? daysSt.state : "";
    const fadeStart = hhmm(this._st(cfg.light_start)?.state);
    const noLight = this._noReachableLight();
    const light = this._lightSummary();
    const radio = this._radioSummary();
    const statusSt = this._st(cfg.status);
    const status =
      statusSt && !isUnavail(statusSt) && statusSt.state ? statusSt.state : "";
    const statusWarn = status.startsWith("FOUT");

    return html`<div
      class="${cx(
        "relative rounded-[20px] border px-4 pb-4 pt-2 @max-[240px]:px-3",
        on && !noLight ? "fib-lit" : "border-line bg-card",
      )}"
    >
      <button
        type="button"
        class="absolute inset-0 cursor-pointer rounded-[20px] transition-colors hover:bg-white/[.04]"
        aria-label=${`${name} ${time} — ${this._nextText(on)}`}
        @click=${() => this._open()}
      ></button>

      <div class="${type.small} pointer-events-none relative grid gap-2">
        <!-- header: icon · title · master toggle -->
        <div class="flex min-h-[48px] items-center gap-2.5 @max-[240px]:gap-1">
          <!-- Half a column has no room for the icon beside the name. -->
          <span
            class="flex flex-none @max-[240px]:hidden ${on ? "text-accent" : "text-ink2"}"
            ><fib-icon
              class="h-[24px] w-[24px] [--mdc-icon-size:24px]"
              icon=${icon}
            ></fib-icon
          ></span>
          <span class="flex min-w-0 flex-1 items-center gap-1">
            <span class="${type.name} min-w-0 text-ink [overflow-wrap:anywhere]"
              >${name}</span
            >${arrow}
          </span>
          ${
            cfg.enable
              ? html`<span class="pointer-events-auto flex items-center">
                  ${onOff(this._toggles(cfg.enable, t(hl, "alarm.alarm_on")))}
                </span>`
              : ""
          }
        </div>

        <!-- time + day mode -->
        <div class="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
          <span
            class="text-[34px] font-semibold leading-none tabular-nums text-ink"
            >${time}</span
          >
          ${
            dayMode
              ? html`<span
                  class="rounded-full border border-line bg-card2 px-3 py-1 font-semibold text-ink2"
                  >${dayMode}</span
                >`
              : ""
          }
        </div>

        <!-- next occurrence · fade start -->
        <div class="text-ink2">
          ${this._nextText(on)}${
            fadeStart
              ? html` · ${t(hl, "alarm.light_from", { time: fadeStart })}`
              : ""
          }
        </div>

        <div class="h-px bg-line"></div>

        <!-- light + radio summaries -->
        <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
          ${this._renderLightBit(hl, noLight, light)}
          ${radio ? this._bit("solar:soundwave-bold-duotone", radio.text) : ""}
        </div>

        <!-- status -->
        ${
          status
            ? html`<div
                class="${cx(
                  "[overflow-wrap:anywhere]",
                  statusWarn ? "font-semibold text-amber" : "text-ink2",
                )}"
              >
                ${status}
              </div>`
            : ""
        }
      </div>
    </div>`;
  }

  /** Masonry hint — a tall tile (time + summaries + status), or one row. */
  getCardSize(): number {
    return this.config?.variant === "compact" ? 1 : 4;
  }

  getGridOptions(): { columns: number | string; rows: string } {
    const compact = this.config?.variant === "compact";
    return { columns: compact ? "full" : 6, rows: "auto" };
  }
}
