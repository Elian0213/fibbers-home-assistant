/* ================================================================== *
 * fibbers-light-detail — the full light control used by the more-info modal.
 * Single light: a brightness bar in the lamp's colour, the colour wheel (or a
 * warm→cool slider) and saved favourites. Opened from a room/group (siblings): a
 * whole-room bar, one warm-centred wheel with a named marker per lamp (colour lamps
 * by hue/saturation, warm-only lamps by kelvin; drag a marker onto another to link
 * them), a bar for the selected lamp, the lamps as a list, and two actions —
 * colour every lamp like the selected one, or save the room as a scene.
 *
 * This file is the thin element: HA/card wiring, the brightness/temp/group value
 * sliders (shared setupSlider pipeline), favourites storage and render glue. The
 * colour/warm wheel + grouping state machine lives in the WheelController
 * (light-detail-wheel.ts); the presentational fragments in light-detail-views.ts;
 * the pure geometry + lamp accessors in light-detail-math.ts / light-detail-lamps.ts.
 * ================================================================== */
import { LitElement, html, unsafeCSS, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { showToast } from "@core/toast";
import { t } from "@shared/i18n";
import { cardShell } from "@shared/shells";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { setupSlider, type SliderController } from "@shared/ui";
import { pctFromX, brightnessPct, clamp, pickEntity } from "@shared/util";
import type {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
// Wheel/scrollbar/container-query CSS — real CSS, co-located; Vite inlines it.
import lightDetailCss from "./light-detail.css?inline";

import { WheelController } from "./light-detail-wheel";
import {
  lampState,
  lampAttr,
  lampOn,
  lampUnavail,
  lampKRange,
  lampHasColor,
  lampHasTemp,
  lampColour,
} from "./light-detail-lamps";
import {
  brightnessBar,
  favouritesRow,
  joinNames,
  lampList,
  renderHeader,
  renderRoomBar,
  roomActions,
  sliderRow,
  wheelDisc,
  type LightDetailHost,
} from "./light-detail-views";
import {
  DEFAULT_ENTITY,
  DEFAULT_FAVOURITES,
  addFavourite,
  loadLocal,
  parseFavourites,
  removeFavourite,
  saveLocal,
  serializeFavourites,
  type Favourite,
} from "./light-favourites";

const EDITOR_SCHEMA = [
  { name: "entity", required: true, selector: { entity: { domain: "light" } } },
  { name: "name", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  {
    name: "siblings",
    selector: { entity: { domain: "light", multiple: true } },
  },
  { name: "groupName", selector: { text: {} } },
  {
    name: "favourites_entity",
    selector: { entity: { domain: "input_text" } },
  },
];

/** YAML/editor config accepted by `fibbers-light-detail`. */
export interface LightDetailConfig extends LovelaceCardConfig {
  entity: string;
  name?: string;
  icon?: string;
  title?: string;
  groupName?: string;
  siblings?: string[];
  /** input_text holding the shared favourites; defaults to input_text.fibbers_light_favourites when it exists. */
  favourites_entity?: string;
  /** Starting favourites, e.g. `[[2700], [30, 90]]` (kelvin, or hue + saturation). */
  favourites?: unknown;
}

/**
 * fibbers-light-detail — a full light control (brightness, colour wheel or
 * temperature, favourites) and, when opened for a room/group, a multi-lamp room
 * picker.
 */
@customElement("fibbers-light-detail")
export class FibbersLightDetail
  extends LitElement
  implements LovelaceCard, LightDetailHost
{
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() config!: LightDetailConfig;

  private _sl: Record<string, SliderController> = {};

  // Favourites when no input_text holds them (this browser only).
  @state() private _localFavs: Favourite[] | null = loadLocal();

  /** The colour/warm wheel + ephemeral grouping engine (a ReactiveController). */
  readonly wheel = new WheelController(this);

  static styles = [twSheet, unsafeCSS(lightDetailCss)];

  static getStubConfig(
    _hass: HomeAssistant,
    entities: string[],
    entitiesFallback: string[],
  ): LightDetailConfig {
    return {
      type: "custom:fibbers-light-detail",
      entity: pickEntity("light", entities, entitiesFallback, "light.example"),
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA, {
      siblings: "Room lamps",
      groupName: "Room name",
    });
  }

  setConfig(config: LightDetailConfig): void {
    if (!config || !config.entity || !config.entity.startsWith("light.")) {
      throw new Error("fibbers-light-detail: `entity` must be a light.*");
    }
    this.config = config;
    // Brightness + temperature keep the shared slider pipeline (active lamp).
    this._sl = this._sl || {};
    this._mk("bri", (pct) => {
      const p = Math.round(pct);
      // Drives the focused lamp's whole colour-group (a solo lamp is a group of one).
      const ids = this.wheel.membersOf(this.config.entity);
      // Mirror light-row: dragging to zero turns the lamp off, not turn_on 0%.
      if (p <= 0) this._callOff(ids);
      else this.call({ brightness_pct: p }, ids);
    });
    this._mk("temp", (pct) => {
      const [lo, hi] = this._kRange();
      this.call({
        color_temp_kelvin: Math.round(lo + (pct / 100) * (hi - lo)),
      });
    });
    // Room bar: one slider driving every lamp at once (mirrors light-group).
    this._mk(
      "grp",
      (pct) => {
        const p = Math.round(pct);
        if (p <= 0) this._callOff(this.lamps());
        else this.call({ brightness_pct: p }, this.lamps());
      },
      () => this.allUnavail(),
    );
    // Ephemeral colour groups reset when the room's lamps change.
    const sig = Array.isArray(config.siblings)
      ? config.siblings.join(",")
      : config.entity;
    this.wheel.reset(sig);
  }

  private _mk(
    key: string,
    commit: (v: number) => void,
    guard?: () => boolean,
  ): void {
    // Construct once and reuse (a fresh SliderHold per setConfig would stack
    // controllers on the host); the commit closure reads live state, so a
    // re-config needs no rebuild.
    if (this._sl[key]) {
      this._sl[key].hold.clear();
      return;
    }
    this._sl[key] = setupSlider({
      host: this,
      guard: guard || (() => this.unavail()),
      read: (e) => Math.round(pctFromX(e.clientX, e.currentTarget as Element)),
      base: () => this.pct(key),
      commit,
      debounceMs: 120,
      hold: { tolerance: 2, timeout: 2500 },
    });
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    Object.values(this._sl || {}).forEach((s) => s.dispose());
  }

  // --- host contract (WheelHost + LightDetailHost) ------------------------------

  /** Lamp set: the room's live siblings, else just this light. */
  lamps(): string[] {
    const ids = this.config.siblings;
    const live = Array.isArray(ids)
      ? ids.filter((id) => lampState(this.hass, id))
      : [this.config.entity];
    return live.length ? live : [this.config.entity];
  }

  /** The focused lamp — brightness/temp sliders + favourites + keyboard drive it. */
  get active(): string {
    return this.config.entity;
  }

  /** The brightness/temp/group slider controller for a key. */
  slider(key: string): SliderController {
    return this._sl[key];
  }

  /** True when the active lamp is unavailable (disables its sliders). */
  unavail(): boolean {
    return lampUnavail(this.hass, this.config.entity);
  }

  /** The whole room is gone only when every lamp is — gates the group slider. */
  allUnavail(): boolean {
    return this.lamps().every((id) => lampUnavail(this.hass, id));
  }

  private _room(): boolean {
    return this.lamps().length > 1;
  }

  private _kRange(): [number, number] {
    return lampKRange(this.hass, this.config.entity);
  }

  /** `light.turn_on` with `data` on one or many entities. */
  call(data: Record<string, unknown>, id?: string | string[]): void {
    if (!this.hass) return;
    const entityId = id || this.config.entity;
    Promise.resolve(
      this.hass.callService("light", "turn_on", {
        entity_id: entityId,
        ...data,
      }),
    ).catch(() => {});
  }

  private _callOff(id?: string | string[]): void {
    if (!this.hass) return;
    const entityId = id || this.config.entity;
    Promise.resolve(
      this.hass.callService("light", "turn_off", { entity_id: entityId }),
    ).catch(() => {});
  }

  /** Apply one service call to every lamp (or the active one). */
  applyAll(data: Record<string, unknown>): void {
    if (this._room()) this.lamps().forEach((id) => this.call(data, id));
    else this.call(data);
  }

  /** Toggle a lamp (or the active one), dropping its stale brightness hold. */
  toggle(id?: string): void {
    const target = id || this.config.entity;
    if (!this.hass || lampUnavail(this.hass, target)) return;
    // Turning the active lamp off: drop its brightness hold so no stale % lingers.
    if (target === this.config.entity && lampOn(this.hass, target))
      this._sl.bri.hold.clear();
    this.hass.callService("light", "toggle", { entity_id: target });
  }

  /** Make a lamp the active one (brightness/temp sliders + favourites + keyboard). */
  selectActive(id: string): void {
    if (id && id !== this.config.entity) {
      Object.values(this._sl || {}).forEach((s) => s.hold.clear());
      this.config = { ...this.config, entity: id };
    }
    this.requestUpdate();
  }

  // --- favourites ---------------------------------------------------------------

  private _favEntity(): string | null {
    const id = this.config.favourites_entity || DEFAULT_ENTITY;
    return this.hass?.states[id] ? id : null;
  }

  /** The shared favourites: the input_text, else this browser's, else the defaults. */
  favourites(): Favourite[] {
    const ent = this._favEntity();
    const stored = ent
      ? parseFavourites(this.hass!.states[ent].state)
      : this._localFavs;
    return (
      stored || parseFavourites(this.config.favourites) || DEFAULT_FAVOURITES
    );
  }

  private _storeFavourites(list: Favourite[]): void {
    const ent = this._favEntity();
    if (ent && this.hass) {
      Promise.resolve(
        this.hass.callService("input_text", "set_value", {
          entity_id: ent,
          value: serializeFavourites(list),
        }),
      ).catch(() => {});
    } else {
      saveLocal(list);
      this._localFavs = list;
    }
  }

  /** Apply a favourite to the selected lamp and the lamps linked to it. */
  applyFavourite(f: Favourite): void {
    const ids = this.wheel.membersOf(this.config.entity);
    this.call(
      "k" in f ? { color_temp_kelvin: f.k } : { hs_color: [f.h, f.s] },
      ids,
    );
  }

  /** Save what the selected lamp shows now; a near-duplicate is ignored. */
  saveFavourite(): void {
    const c = lampColour(this.hass, this.config.entity);
    if (c) this._storeFavourites(addFavourite(this.favourites(), c));
  }

  /** Forget a favourite, with an undo. */
  removeFavourite(index: number): void {
    const before = this.favourites();
    this._storeFavourites(removeFavourite(before, index));
    showToast({
      hass: this.hass,
      message: t(this.hass, "light_detail.favourite_removed"),
      action: {
        label: t(this.hass, "common.undo"),
        run: () => this._storeFavourites(before),
      },
    });
  }

  // --- room actions -------------------------------------------------------------

  /** Copy the selected lamp's colour to every lamp in the room. */
  colourAll(): void {
    const id = this.config.entity;
    if (this.wheel.isWarm(id))
      this.applyAll({ color_temp_kelvin: Math.round(this.wheel.dispK(id)) });
    else this.applyAll({ hs_color: this.wheel.dispHs(id).map(Math.round) });
  }

  /** Snapshot the room's lamps into a new scene named after the room. */
  saveScene(): void {
    if (!this.hass) return;
    const room = this.config.groupName || t(this.hass, "light_detail.lights");
    const slug = room
      .toLowerCase()
      .normalize("NFD")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
    const stamp = new Date()
      .toISOString()
      .slice(0, 16)
      .replace(/[^0-9]/g, "");
    Promise.resolve(
      this.hass.callService("scene", "create", {
        scene_id: `fibbers_${slug}_${stamp}`,
        snapshot_entities: this.lamps(),
      }),
    )
      .then(() =>
        showToast({
          hass: this.hass,
          message: t(this.hass, "light_detail.scene_saved", { room }),
        }),
      )
      .catch(() => {});
  }

  // --- brightness / temperature / group sliders (value mapping) -----------------

  // Average brightness of the lit lamps among `ids`; lamps without a brightness
  // (on/off only) don't feed it — they'd inject a phantom 100%.
  private _avg(ids: string[]): number {
    let sum = 0;
    let withBrightness = 0;
    let on = 0;
    ids.forEach((id) => {
      if (!lampOn(this.hass, id)) return;
      on += 1;
      if (lampAttr(this.hass, id, "brightness") != null) {
        sum += brightnessPct(lampState(this.hass, id));
        withBrightness += 1;
      }
    });
    if (withBrightness) return Math.round(sum / withBrightness);
    return on ? 100 : 0;
  }

  /** The displayed 0–100 value for a slider key (bri/temp/grp), holds applied. */
  pct(key: string): number {
    const s = this._sl[key];
    const active = this.config.entity;
    let raw = 0;
    if (key === "bri") raw = this._avg(this.wheel.membersOf(active));
    else if (key === "grp") raw = this._avg(this.lamps());
    else if (key === "temp") {
      const [lo, hi] = this._kRange();
      const k = Number(lampAttr(this.hass, active, "color_temp_kelvin"));
      raw = Number.isFinite(k)
        ? clamp(((k - lo) / (hi - lo)) * 100, 0, 100)
        : 50;
    }
    // Only unavailable = gone; an off lamp still holds its dragged value so
    // dragging it on doesn't snap 60→0→60 during the turn-on round trip.
    return Math.round(
      s.value(raw, key === "grp" ? this.allUnavail() : this.unavail()),
    );
  }

  // --- layouts ------------------------------------------------------------------

  // Header, whole-room bar, then wheel | (selected-lamp bar, lamp list, actions) —
  // two columns from 700px, one column below (see light-detail.css).
  private _roomLayout(hl: unknown): TemplateResult {
    const ids = this.wheel.membersOf(this.config.entity);
    return html`
      ${renderRoomBar(this, hl)}
      ${brightnessBar(this, "grp", t(hl, "light_detail.whole_room"), {
        disabled: this.allUnavail(),
      })}
      <div class="room-layout">
        <div class="room-wheel">${wheelDisc(this, hl)}</div>
        <div class="room-side">
          ${brightnessBar(
            this,
            "bri",
            t(hl, "light_detail.lamp_brightness", {
              name: joinNames(this, ids),
            }),
            { colourOf: this.config.entity },
          )}
          ${lampList(this, hl)} ${roomActions(this, hl)}
        </div>
      </div>
    `;
  }

  private _single(hl: unknown): TemplateResult {
    const cfg = this.config;
    const head = renderHeader(this, hl, lampOn(this.hass, cfg.entity));
    if (this.unavail()) return head;
    const [lo, hi] = this._kRange();
    const curK = Math.round(lo + (this.pct("temp") / 100) * (hi - lo));
    const hasColor = lampHasColor(this.hass, cfg.entity);
    const hasTemp = lampHasTemp(this.hass, cfg.entity);
    let colourOrTemp: TemplateResult | string = "";
    if (hasColor)
      colourOrTemp = html`<div class="single-wheel">
        ${wheelDisc(this, hl)}
      </div>`;
    else if (hasTemp)
      colourOrTemp = sliderRow(
        this,
        "temp",
        t(hl, "light_detail.temperature"),
        `${curK} K`,
        {
          gradient:
            "linear-gradient(90deg,#ff9838,#ffd9a0,#fff6ea,#e6efff,#bcd2ff)",
        },
      );
    return html`
      ${head}
      ${brightnessBar(this, "bri", t(hl, "light_detail.brightness"), {
        colourOf: cfg.entity,
      })}
      ${colourOrTemp} ${hasTemp || hasColor ? favouritesRow(this, hl) : ""}
    `;
  }

  render(): TemplateResult {
    if (!this.config) return html``;
    const hl = this.hass;
    return cardShell(this._room() ? this._roomLayout(hl) : this._single(hl), {
      pad: "lg",
      cls: "grid gap-4",
    });
  }

  getCardSize(): number {
    return 5;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
