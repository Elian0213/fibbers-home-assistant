/* The Alarm window: the switch, the time with arrows, the days, and the light and the radio
 * that go with it. The stations and the volume are on the alarm's own page. */
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerElement } from "@core/register";
import { button } from "@/foundation/button";
import { chip } from "@/foundation/chip";
import { row } from "@/foundation/row";
import { missing, status } from "@/foundation/status";
import { entityToggles, onOff } from "@/foundation/switch";
import { type } from "@/foundation/type";
import { closeWindow } from "@/foundation/window";
import { openBody, WindowBody } from "@/foundation/window-body";
import { t } from "@shared/i18n";
import { activateOnKey } from "@shared/gestures";
import { isUnavail, navigate, debounce } from "@shared/util";
import type { HomeAssistant, HassEntity } from "@/types/home-assistant";
import { alarmTexts, type AlarmConfig } from "@cards/inputs/alarm-config";
import { clockParts, clockTime, hhmm, stepTime } from "@shared/time";

const chevron = (way: "up" | "down"): TemplateResult =>
  html`<svg
    class="h-[26px] w-[26px] flex-none"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.4"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d=${way === "up" ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} />
  </svg>`;

/** fibbers-alarm-window — what the Alarm window shows. */
@registerElement("fibbers-alarm-window")
export class FibbersAlarmWindow extends WindowBody<AlarmConfig> {
  // The time shown while a burst of taps settles; gone once the entity has it.
  @state() private _pendingTime: string | null = null;

  private _toggles = entityToggles(this);

  private _commitTime = debounce((v: string) => this._writeTime(v), 500);

  private _pendingClear?: ReturnType<typeof setTimeout>;

  private _repeatTimer?: ReturnType<typeof setTimeout>;

  private _repeatInterval?: ReturnType<typeof setInterval>;

  /** Tear down the repeat/commit/hold timers so a closed window can't fire late. */
  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._stopRepeat();
    this._commitTime.cancel();
    if (this._pendingClear) clearTimeout(this._pendingClear);
  }

  private _st(id: string | undefined): HassEntity | null {
    return id && this.hass ? this.hass.states[id] : null;
  }

  private _svc(
    domain: string,
    service: string,
    data: Record<string, unknown>,
  ): void {
    if (this.hass)
      Promise.resolve(this.hass.callService(domain, service, data)).catch(
        () => {},
      );
  }

  // --- time stepper ------------------------------------------------------------

  private _displayTime(): string {
    return this._pendingTime ?? hhmm(this._st(this.config.time)?.state);
  }

  /** Drop the pending time once the entity has caught up, after the render. */
  protected updated(): void {
    if (
      this._pendingTime &&
      this._pendingTime === hhmm(this._st(this.config.time)?.state)
    ) {
      this._pendingTime = null;
      if (this._pendingClear) clearTimeout(this._pendingClear);
    }
  }

  private _step(dHours: number, dMinutes: number): void {
    const cur = this._displayTime();
    if (!cur) return;
    const next = stepTime(cur, dHours, dMinutes);
    this._pendingTime = next;
    this._commitTime(next);
    // Safety: never let an unsaved value stick past a few seconds.
    if (this._pendingClear) clearTimeout(this._pendingClear);
    this._pendingClear = setTimeout(() => {
      this._pendingTime = null;
      this.requestUpdate();
    }, 6000);
    this.requestUpdate();
  }

  private _writeTime(v: string): void {
    if (v)
      this._svc("input_datetime", "set_datetime", {
        entity_id: this.config.time,
        time: `${v}:00`,
      });
  }

  // Holding an arrow: once now, then again and again after a short wait. The keys step once.
  private _startRepeat(fn: () => void): void {
    this._stopRepeat();
    fn();
    this._repeatTimer = setTimeout(() => {
      this._repeatInterval = setInterval(fn, 110);
    }, 400);
  }

  private _stopRepeat(): void {
    if (this._repeatTimer) clearTimeout(this._repeatTimer);
    if (this._repeatInterval) clearInterval(this._repeatInterval);
    this._repeatTimer = undefined;
    this._repeatInterval = undefined;
  }

  // --- render ------------------------------------------------------------------

  protected content(): unknown {
    const cfg = this.config;
    const hl = this.hass;
    const wrong = (["time", "enable"] as const).find(
      (option) => cfg[option] && !this._st(cfg[option]),
    );
    if (wrong) return missing(hl, cfg[wrong]!, wrong);
    const time = clockParts(hl, this._displayTime());
    return html`<div class="grid grid-cols-1">
      ${this._renderMaster(hl)}
      ${
        time
          ? html`<div class="mb-[14px] flex items-center justify-center gap-2">
              ${this._stepper(time.hour, "h")}
              <b class="text-[44px] leading-[60px] text-ink" aria-hidden="true"
                >:</b
              >
              ${this._stepper(time.minute, "m")}
              ${
                time.half
                  ? html`<b class="${type.heading} text-ink">${time.half}</b>`
                  : nothing
              }
            </div>`
          : status(hl, {
              kind: "empty",
              title: t(hl, "common.not_available"),
              within: true,
            })
      }
      ${this._renderDays(hl)} ${this._renderParts(hl)}
    </div>`;
  }

  protected footer(): unknown {
    if (!this.config.config_path) return null;
    return button(t(this.hass, "alarm.all_settings"), () => this._openConfig());
  }

  private _renderMaster(hl: unknown): TemplateResult | typeof nothing {
    const cfg = this.config;
    if (!cfg.enable) return nothing;
    const name = t(hl, "alarm.title");
    return html`<div
      class="flex min-h-[56px] items-center justify-between gap-3"
    >
      <span class="${type.name} text-ink">${name}</span>
      ${onOff(this._toggles(cfg.enable, name))}
    </div>`;
  }

  // The hours or the minutes: an arrow up, the two large digits, an arrow down.
  private _stepper(value: string, field: "h" | "m"): TemplateResult {
    const hl = this.hass;
    const dH = field === "h" ? 1 : 0;
    const dM = field === "m" ? 1 : 0;
    const up = t(hl, field === "h" ? "alarm.hour_up" : "alarm.minute_up");
    const down = t(hl, field === "h" ? "alarm.hour_down" : "alarm.minute_down");
    const arrow = (
      way: "up" | "down",
      label: string,
      dhr: number,
      dmin: number,
    ): TemplateResult =>
      html`<button
        type="button"
        class="flex h-[48px] w-[72px] cursor-pointer items-center justify-center rounded-box text-ink transition-transform hover:bg-card2 active:scale-90"
        aria-label=${label}
        @pointerdown=${() => this._startRepeat(() => this._step(dhr, dmin))}
        @pointerup=${() => this._stopRepeat()}
        @pointerleave=${() => this._stopRepeat()}
        @pointercancel=${() => this._stopRepeat()}
        @keydown=${activateOnKey(() => this._step(dhr, dmin))}
      >
        ${chevron(way)}
      </button>`;
    return html`<div class="flex flex-col items-center">
      ${arrow("up", up, dH, dM)}
      <b
        class="block w-[72px] text-center text-[52px] leading-[60px] tabular-nums text-ink"
        >${value}</b
      >
      ${arrow("down", down, -dH, -dM)}
    </div>`;
  }

  private _renderDays(hl: unknown): TemplateResult | typeof nothing {
    const cfg = this.config;
    const st = this._st(cfg.days);
    const options = (st?.attributes.options as string[]) || [];
    if (!cfg.days || !options.length) return nothing;
    return html`<div
      class="grid grid-cols-[repeat(auto-fit,minmax(96px,1fr))] gap-2"
      role="group"
      aria-label=${t(hl, "alarm.days")}
    >
      ${options.map((o) =>
        chip({
          label: o,
          on: o === st?.state,
          onTap: () =>
            this._svc("input_select", "select_option", {
              entity_id: cfg.days,
              option: o,
            }),
        }),
      )}
    </div>`;
  }

  // The switch of a part, when it has one that answers.
  private _switch(
    id: string | undefined,
    name: string,
  ): TemplateResult | undefined {
    const st = this._st(id);
    return id && st && !isUnavail(st)
      ? onOff(this._toggles(id, name))
      : undefined;
  }

  // "Slowly brighter from 07:15", else "20 min → 100%".
  private _lightLine(hl: unknown): string {
    const cfg = this.config;
    const from = clockTime(hl, this._st(cfg.light_start)?.state);
    if (from) return t(hl, "alarm.light_line", { time: from });
    const dur = Number(this._st(cfg.duration)?.state);
    const bri = Number(this._st(cfg.brightness)?.state);
    return [
      Number.isFinite(dur) ? `${dur} min` : "",
      Number.isFinite(bri) ? `→ ${bri}%` : "",
    ]
      .filter(Boolean)
      .join(" ");
  }

  // "Radio Two, volume 25%".
  private _radioLine(hl: unknown): string {
    const cfg = this.config;
    const station = this._st(cfg.station);
    const vol = Number(this._st(cfg.volume)?.state);
    return [
      station && !isUnavail(station) ? station.state : "",
      Number.isFinite(vol) ? t(hl, "media.volume_at", { n: vol }) : "",
    ]
      .filter(Boolean)
      .join(", ");
  }

  // The light and the radio that go with the alarm, each only when it's set up.
  private _renderParts(hl: unknown): TemplateResult | typeof nothing {
    const cfg = this.config;
    const parts = [
      (cfg.light_enable || cfg.light_start || cfg.duration || cfg.brightness) &&
        row({
          name: t(hl, "alarm.light"),
          second: this._lightLine(hl),
          control: this._switch(cfg.light_enable, t(hl, "alarm.light")),
        }),
      (cfg.radio_enable || cfg.station || cfg.volume) &&
        row({
          name: t(hl, "alarm.radio"),
          second: this._radioLine(hl),
          control: this._switch(cfg.radio_enable, t(hl, "alarm.radio")),
        }),
    ].filter(Boolean);
    if (!parts.length) return nothing;
    return html`<ul class="mt-4 border-t border-line">
      ${parts}
    </ul>`;
  }

  // Close the window first, so going back from the page doesn't open it again.
  private _openConfig(): void {
    const path = this.config.config_path;
    closeWindow();
    if (path) navigate(path);
  }
}

/** Open the Alarm window of this alarm. */
export function openAlarm(hass: HomeAssistant, config: AlarmConfig): void {
  openBody("fibbers-alarm-window", config, {
    heading: config.name || t(hass, "alarm.title"),
    line: (now) => alarmTexts(now, config).line,
    hass,
    entity: config.enable || config.time,
  });
}
