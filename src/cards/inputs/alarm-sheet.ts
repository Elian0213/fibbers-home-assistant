/* The body of the alarm bottom sheet (opened by fibbers-alarm in the
 * shared sheet chrome). Holds the settings that change week to week: master toggle, an
 * inline ± time stepper, day chips, and a "Wekradio" block (on/off, station list,
 * volume). Not a picker card — defined here and imported for its side-effect from
 * index.ts. */
import { LitElement, html, css, nothing, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { registerElement } from "@core/register";
import { chip, chipRow } from "@/foundation/chip";
import { arrow, arrowTo } from "@/foundation/row";
import { type Range, SlideBar, slider } from "@/foundation/slider";
import { entityToggles, onOff } from "@/foundation/switch";
import { type } from "@/foundation/type";
import { closeWindow } from "@/foundation/window";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { activateOnKey } from "@shared/ui";
import { isUnavail, navigate, debounce, type Debounced } from "@shared/util";
import { cx, pressable } from "@shared/variants";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
} from "@/types/home-assistant";
import {
  assertAlarmConfig,
  type AlarmConfig,
} from "@cards/inputs/alarm-config";
import { hhmm, stepTime } from "@shared/time";
import { radioLogo } from "./radio-logo";
import "@shared/icon";

/**
 * fibbers-alarm-sheet — the alarm sheet body (master toggle, ± time stepper, day
 * chips, wake-radio on/off + station + volume). Rendered inside the shared sheet.
 */
@registerElement("fibbers-alarm-sheet")
export class FibbersAlarmSheet extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: AlarmConfig;

  // Optimistic HH:MM shown while a burst of ± taps settles; cleared once the
  // entity reports the committed value (or by a safety timer).
  @state() private _pendingTime: string | null = null;

  private _toggles = entityToggles(this);

  private _volume = new SlideBar(this, {
    range: () => this._volBounds(),
    current: () => {
      const n = Number(this._st(this.config.volume)?.state);
      return Number.isFinite(n) ? n : this._volBounds().min;
    },
    commit: (v) => this._writeVolume(v),
  });

  private _commitTime!: Debounced<[string]>;

  private _pendingClear?: ReturnType<typeof setTimeout>;

  private _repeatTimer?: ReturnType<typeof setTimeout>;

  private _repeatInterval?: ReturnType<typeof setInterval>;

  // Station logo URLs that failed to load — fall back to the icon for these.
  private _logoBroken = new Set<string>();

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
      }
    `,
  ];

  setConfig(config: AlarmConfig): void {
    assertAlarmConfig(config, "fibbers-alarm-sheet");
    this.config = config;
    this._commitTime = debounce((v: string) => this._writeTime(v), 500);
  }

  /** Tear down the repeat/commit/hold timers so a torn-down sheet can't fire late. */
  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._stopRepeat();
    if (this._commitTime) this._commitTime.cancel();
    if (this._pendingClear) clearTimeout(this._pendingClear);
  }

  // --- entity helpers ----------------------------------------------------------

  private _st(id: string | undefined): HassEntity | null {
    return id && this.hass ? this.hass.states[id] : null;
  }

  private _on(id: string | undefined, dflt = false): boolean {
    const st = this._st(id);
    return st ? st.state === "on" : dflt;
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

  /**
   * Drop the optimistic time once the entity has caught up — after render, not
   * during it, so we never schedule an update mid-render.
   */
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
    // Safety: never let an unsaved optimistic value stick past a few seconds.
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

  // Press-and-hold repeat for the ± buttons: fire once now, then repeat after a
  // short delay until release. Keyboard uses a single activateOnKey step instead.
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

  // --- volume ------------------------------------------------------------------

  private _volBounds(): Range {
    const a = this._st(this.config.volume)?.attributes || {};
    const min = Number(a.min != null ? a.min : 0);
    const max = Number(a.max != null ? a.max : 100);
    const raw = Number(a.step);
    const step = Number.isFinite(raw) && raw > 0 ? raw : 1;
    return { min, max: max > min ? max : min + 1, step };
  }

  private _volDisabled(): boolean {
    return (
      isUnavail(this._st(this.config.volume)) ||
      (!!this.config.radio_enable && !this._on(this.config.radio_enable, true))
    );
  }

  private _writeVolume(v: number): Promise<unknown> | undefined {
    if (!this.hass || !this.config.volume) return undefined;
    return this.hass.callService("input_number", "set_value", {
      entity_id: this.config.volume,
      value: v,
    });
  }

  // --- render ------------------------------------------------------------------

  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    const hl = this.hass;
    return html`<div class="flex flex-col gap-4 pt-1">
      ${this._renderMaster(hl)} ${this._renderTime(hl)} ${this._renderDays(hl)}
      ${this._renderRadio(hl)} ${this._renderFooter(hl)}
    </div>`;
  }

  private _renderMaster(hl: unknown): TemplateResult | string {
    const cfg = this.config;
    if (!cfg.enable) return "";
    return html`<div class="flex items-center justify-between gap-3">
      <span class="${type.name} text-ink">${t(hl, "alarm.alarm_on")}</span>
      ${onOff(this._toggles(cfg.enable, t(hl, "alarm.alarm_on")))}
    </div>`;
  }

  private _renderTime(hl: unknown): TemplateResult {
    const cfg = this.config;
    const time = this._displayTime();
    const disabled = !time;
    const dur = Number(this._st(cfg.duration)?.state);
    const bri = Number(this._st(cfg.brightness)?.state);
    const fadeStart = hhmm(this._st(cfg.light_start)?.state);
    // Helper text: "licht vanaf 08:40 · 20 min → 100%".
    const bits: string[] = [];
    if (fadeStart) bits.push(t(hl, "alarm.light_from", { time: fadeStart }));
    const lightBits: string[] = [];
    if (Number.isFinite(dur)) lightBits.push(`${dur} min`);
    if (Number.isFinite(bri)) lightBits.push(`→ ${bri}%`);
    if (lightBits.length) bits.push(lightBits.join(" "));
    return html`<div class="flex flex-col gap-1.5">
      <div class="flex items-center justify-center gap-3">
        ${this._stepper(time, "h")} ${this._stepper(time, "m")}
      </div>
      ${
        bits.length && !disabled
          ? html`<div class="${type.small} text-center text-ink2">
              ${bits.join(" · ")}
            </div>`
          : ""
      }
    </div>`;
  }

  // One HH or MM column: up button, the two big digits, down button.
  private _stepper(time: string, field: "h" | "m"): TemplateResult {
    const hl = this.hass;
    const value = time ? time.split(":")[field === "h" ? 0 : 1] : "--";
    const dH = field === "h" ? 1 : 0;
    const dM = field === "m" ? 1 : 0;
    const up = t(hl, field === "h" ? "alarm.hour_up" : "alarm.minute_up");
    const down = t(hl, field === "h" ? "alarm.hour_down" : "alarm.minute_down");
    const button = (
      way: "up" | "down",
      label: string,
      dhr: number,
      dmin: number,
    ): TemplateResult =>
      html`<button
        type="button"
        class="${cx(
          "flex h-[48px] w-[64px] items-center justify-center rounded-[14px] bg-card2 text-accent",
          "transition-transform active:scale-90",
          pressable({ hover: "bright" }),
          !time && "pointer-events-none opacity-40",
        )}"
        aria-label=${label}
        @pointerdown=${() => this._startRepeat(() => this._step(dhr, dmin))}
        @pointerup=${() => this._stopRepeat()}
        @pointerleave=${() => this._stopRepeat()}
        @pointercancel=${() => this._stopRepeat()}
        @keydown=${activateOnKey(() => this._step(dhr, dmin))}
      >
        ${arrowTo(way)}
      </button>`;
    return html`<div class="flex flex-col items-center gap-1.5">
      ${button("up", up, dH, dM)}
      <span
        class="w-[64px] text-center text-[34px] font-semibold leading-none tabular-nums text-ink"
        >${value}</span
      >
      ${button("down", down, -dH, -dM)}
    </div>`;
  }

  private _renderDays(hl: unknown): TemplateResult | string {
    const cfg = this.config;
    const st = this._st(cfg.days);
    const options = (st?.attributes.options as string[]) || [];
    if (!cfg.days || !options.length) return "";
    const current = st?.state;
    return html`<div class="flex flex-col gap-1.5">
      <span class="${type.small} text-ink2">${t(hl, "alarm.days")}</span>
      ${chipRow(
        options.map((o) =>
          chip({
            label: o,
            on: o === current,
            onTap: () =>
              this._svc("input_select", "select_option", {
                entity_id: cfg.days,
                option: o,
              }),
          }),
        ),
      )}
    </div>`;
  }

  private _renderRadio(hl: unknown): TemplateResult | string {
    const cfg = this.config;
    // The whole block is absent when no radio entities are configured.
    if (!cfg.radio_enable && !cfg.station && !cfg.volume) return "";
    const radioOn = this._on(cfg.radio_enable, true);
    return html`<div class="flex flex-col gap-3 border-t border-line pt-3">
      <h3 class="${type.heading} m-0 text-ink">
        ${t(hl, "alarm.radio_section")}
      </h3>
      ${
        cfg.radio_enable
          ? html`<div class="flex items-center justify-between gap-3">
              <span class="${type.name} text-ink"
                >${t(hl, "alarm.radio_on")}</span
              >
              ${onOff(this._toggles(cfg.radio_enable, t(hl, "alarm.radio_on")))}
            </div>`
          : ""
      }
      ${this._renderStations(hl, radioOn)} ${this._renderVolume(hl)}
    </div>`;
  }

  // The station's logo (from the radio-browser directory) in a fixed slot, or a
  // radio-wave icon while it resolves / when there's none / if the image fails.
  private _stationLogo(station: string): TemplateResult {
    const url = this._logoBroken.has(station)
      ? null
      : radioLogo(station, () => this.requestUpdate());
    return html`<span
      class="flex h-[28px] w-[28px] flex-none items-center justify-center overflow-hidden rounded-[6px] bg-card2"
    >
      ${
        url
          ? html`<img
              src=${url}
              alt=""
              class="h-[28px] w-[28px] object-contain"
              @error=${() => {
                this._logoBroken.add(station);
                this.requestUpdate();
              }}
            />`
          : html`<fib-icon
              class="h-[16px] w-[16px] text-ink2 [--mdc-icon-size:16px]"
              icon="solar:soundwave-bold-duotone"
            ></fib-icon>`
      }
    </span>`;
  }

  private _renderStations(
    hl: unknown,
    radioOn: boolean,
  ): TemplateResult | string {
    const cfg = this.config;
    const st = this._st(cfg.station);
    const options = (st?.attributes.options as string[]) || [];
    if (!cfg.station || !options.length) return "";
    const current = st?.state;
    return html`<div>
      <span class="${type.small} mb-1.5 block text-ink2"
        >${t(hl, "alarm.station")}</span
      >
      <div
        class="fib-scroll max-h-[240px] overflow-auto overscroll-contain rounded-[14px] border border-line bg-card p-1"
        role="listbox"
        tabindex=${radioOn ? nothing : 0}
        aria-label=${t(hl, "alarm.station")}
      >
        ${options.map(
          (o) =>
            html`<button
              type="button"
              role="option"
              aria-selected=${o === current ? "true" : "false"}
              ?disabled=${!radioOn}
              class="${cx(
                type.body,
                "flex min-h-[48px] w-full items-center justify-between gap-2 rounded-[10px] px-3 py-1.5 text-left disabled:cursor-default disabled:opacity-60",
                pressable({ hover: "tint" }),
                o === current ? "text-accent" : "text-ink",
              )}"
              @click=${() =>
                this._svc("input_select", "select_option", {
                  entity_id: cfg.station,
                  option: o,
                })}
            >
              <span class="flex min-w-0 items-center gap-2">
                ${this._stationLogo(o)}
                <span class="min-w-0 [overflow-wrap:anywhere]">${o}</span>
              </span>
              ${
                o === current
                  ? html`<fib-icon
                      class="h-[20px] w-[20px] flex-none text-accent [--mdc-icon-size:20px]"
                      icon="solar:check-circle-bold-duotone"
                    ></fib-icon>`
                  : ""
              }
            </button>`,
        )}
      </div>
    </div>`;
  }

  // With the radio off it can't be changed, and stays there so the window doesn't jump.
  private _renderVolume(hl: unknown): TemplateResult | string {
    if (!this.config.volume) return "";
    const label = t(hl, "alarm.volume");
    const text = `${Math.round(this._volume.value)}%`;
    return html`<div>
      <span class="${type.small} mb-1.5 block text-ink2">${label}</span>
      ${
        this._volDisabled()
          ? html`<div
              class="${type.body} flex h-[48px] items-center rounded-[14px] border border-line px-4 text-ink2"
            >
              ${isUnavail(this._st(this.config.volume)) ? t(hl, "common.offline") : text}
            </div>`
          : slider({ bar: this._volume, label, text })
      }
    </div>`;
  }

  private _renderFooter(hl: unknown): TemplateResult | string {
    const cfg = this.config;
    if (!cfg.config_path) return "";
    return html`<button
      type="button"
      class="${cx(
        type.name,
        "flex min-h-[48px] w-full items-center justify-between gap-2 rounded-[14px] border border-line bg-card2 px-4 py-2 text-left text-ink",
        pressable({ hover: "bright" }),
      )}"
      @click=${() => this._openConfig()}
    >
      <span>${t(hl, "alarm.full_config")}</span>
      ${arrow}
    </button>`;
  }

  // Close the sheet first (so back-navigation from the target lands on a clean
  // Huis tab, not a reopened sheet), then navigate.
  private _openConfig(): void {
    const path = this.config.config_path;
    closeWindow();
    if (path) navigate(path);
  }

  /** Loosely sized — the modal lays this out, not HA's grid. */
  getCardSize(): number {
    return 6;
  }
}
