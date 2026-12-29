/* A lamp, a room or the whole house: how many are on, a switch and a slider. Its name opens the
 * light window.
 *
 *   type: custom:fibbers-light
 *   entity: light.living_room        # a lamp or a group; or `entities`, or `area`
 *   size: small                      # a tile without the slider */
import { html, type TemplateResult } from "lit";

import { formEditor } from "@core/editor";
import { inEditor } from "@core/in-editor";
import { registerCard } from "@core/register";
import { line, tile } from "@/foundation/row";
import { SlideBar, slider } from "@/foundation/slider";
import { missing, status } from "@/foundation/status";
import { noAnswer, onOff, Toggle } from "@/foundation/switch";
import { type } from "@/foundation/type";
import { cx } from "@/foundation/variants";
import { HomeCard } from "@cards/home/home-card";
import { withUnit } from "@cards/home/number-math";
import { setLightBrightness } from "@shared/actions";
import { longPress } from "@shared/gestures";
import { t } from "@shared/i18n";
import "@shared/icon";
import {
  areaIdOf,
  friendlyName,
  isLight,
  isUnavail,
  pickEntity,
} from "@shared/util";
import type {
  HomeAssistant,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";

import { lampModes, lampsNow, lampsOf } from "./lamps";
import { openLights } from "./light-window";

const SIZES = ["wide", "small"] as const;

interface LightConfig extends LovelaceCardConfig {
  entity?: string;
  entities?: string[];
  area?: string;
  name?: string;
  icon?: string;
  size?: (typeof SIZES)[number];
  /** The scenes of its window; without them those of the area. */
  scenes?: string[];
  temperature_entity?: string;
  humidity_entity?: string;
  /** The input_text with the saved colors. */
  favourites_entity?: string;
}

const sensor = (kind: string) => ({
  entity: { domain: "sensor", device_class: kind },
});
const SCHEMA = [
  { name: "entity", selector: { entity: { domain: "light" } } },
  {
    name: "entities",
    selector: { entity: { domain: "light", multiple: true } },
  },
  { name: "area", selector: { area: {} } },
  { name: "name", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  {
    name: "size",
    selector: { select: { mode: "dropdown", options: [...SIZES] } },
  },
  {
    name: "scenes",
    selector: { entity: { domain: "scene", multiple: true } },
  },
  { name: "temperature_entity", selector: sensor("temperature") },
  { name: "humidity_entity", selector: sensor("humidity") },
  {
    name: "favourites_entity",
    selector: { entity: { domain: "input_text" } },
  },
];

@registerCard(
  "fibbers-light",
  "Fibbers Light",
  "A lamp, a room or the whole house: a switch, a slider and the light window.",
  {
    docs: "cards-home-light",
    suggest: (_hass, id) => (isLight(id) ? { entity: id } : null),
  },
)
export class FibbersLight extends HomeCard<LightConfig> {
  private _bar = new SlideBar(this, {
    current: () => {
      const { on, pct } = lampsNow(this.hass, this._lamps());
      return pct ?? (on ? 100 : 0);
    },
    commit: (pct) =>
      setLightBrightness(this.hass, this._target(), Math.round(pct)),
    keyStep: 5,
  });

  // Any lamp on: all off. All off: all on.
  private _power = new Toggle(this, {
    name: () => this._name(),
    current: () => lampsNow(this.hass, this._lamps()).on > 0,
    set: (on) =>
      this.hass?.callService("light", on ? "turn_on" : "turn_off", {
        entity_id: this._target(),
      }),
    failed: () => noAnswer(this.hass, this._name()),
  });

  // Holding the slider still opens the window instead of setting a level.
  private _hold = longPress(() => {
    this._bar.pointer.abort();
    this._open();
  });

  static getStubConfig(
    _hass: HomeAssistant,
    entities: string[],
    others: string[],
  ): LightConfig {
    return {
      type: "custom:fibbers-light",
      entity: pickEntity("light", entities, others, "light.example"),
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  protected problem({
    entity,
    entities,
    area,
    size,
  }: LightConfig): string | undefined {
    if (size && !SIZES.includes(size))
      return `size must be ${SIZES.join(" or ")}`;
    if (entities != null && !Array.isArray(entities))
      return "entities must be a list";
    const ids = entities ?? (entity ? [entity] : []);
    if (!ids.every(isLight)) return "entity and entities must be lights";
    return entity || entities || area
      ? undefined
      : "set entity, entities or area";
  }

  setConfig(config: LightConfig): void {
    if (this.config) this._bar.settle();
    super.setConfig(config);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._hold.up();
  }

  /** What the config names, before the members of a group. */
  private _ids(): string[] {
    const { entity, entities, area } = this.config;
    if (entities) return entities;
    if (entity) return [entity];
    return Object.keys(this.hass?.entities ?? {}).filter(
      (id) => isLight(id) && areaIdOf(this.hass, id) === area,
    );
  }

  private _lamps(): string[] {
    return lampsOf(this.hass, this._ids());
  }

  /** The group itself, else its lamps. Without the ones that are offline: a call fails on those. */
  private _target(): string | string[] {
    const { entity, entities } = this.config;
    if (entity && !entities) return entity;
    return this._lamps().filter((id) => !isUnavail(this.hass?.states[id]));
  }

  protected watched(): string[] {
    const { temperature_entity: temp, humidity_entity: hum } = this.config;
    return [
      ...this._ids(),
      ...this._lamps(),
      ...[temp, hum].filter((id): id is string => !!id),
    ];
  }

  private _name(): string {
    const { hass } = this;
    const { name, entity, area } = this.config;
    if (name) return name;
    if (entity) return friendlyName(hass?.states[entity], entity);
    return hass?.areas?.[area ?? ""]?.name ?? t(hass, "light.default_name");
  }

  /** "2 of 3 on, 80%", and what the sensors of the room say. */
  private _second(): string {
    const { hass } = this;
    const { temperature_entity: temp, humidity_entity: hum } = this.config;
    const lamps = this._lamps();
    const { on, pct } = lampsNow(hass, lamps);
    const parts: string[] = [];
    if (!on) parts.push(t(hass, "light_row.off"));
    else {
      if (lamps.length > 1)
        parts.push(t(hass, "room.state_count", { on, total: lamps.length }));
      else if (pct == null) parts.push(t(hass, "light_row.on"));
      if (pct != null) parts.push(`${pct}%`);
    }
    const read = (id: string | undefined, unit: string, decimals: number) => {
      const n = Number(hass?.states[id ?? ""]?.state || NaN);
      if (Number.isFinite(n)) parts.push(withUnit(hass, n, unit, decimals));
    };
    read(temp, "°", 1);
    read(hum, "%", 0);
    return parts.join(", ");
  }

  /** Whether there is anything to dim. A lamp that doesn't say may be. */
  private _dims(): boolean {
    return this._lamps().some((id) => {
      const modes = lampModes(this.hass, id);
      return !modes.length || modes.some((mode) => mode !== "onoff");
    });
  }

  private _open = (): void => {
    const { entity, entities, scenes } = this.config;
    if (this.hass && !inEditor(this))
      openLights(this.hass, {
        name: this._name(),
        entity: entities ? undefined : entity,
        entities: entity && !entities ? undefined : this._ids(),
        scenes,
        favourites_entity: this.config.favourites_entity,
      });
  };

  protected content(): TemplateResult {
    const { hass } = this;
    const { entities, size, icon } = this.config;
    const name = this._name();
    const gone = hass && this._ids().find((id) => !hass.states[id]);
    if (gone)
      return missing(hass, gone, entities ? "entities" : "entity", name);
    const lamps = this._lamps();
    if (hass && !lamps.length)
      return status(hass, {
        kind: "empty",
        title: name,
        text: t(hass, "room.no_lamps"),
      });
    const { on, offline } = lampsNow(hass, lamps);
    const head = {
      name,
      icon:
        icon ??
        hass?.states[this._ids()[0]]?.attributes.icon ??
        "solar:lightbulb-bold-duotone",
      lit: on > 0,
      second: this._second(),
      offline: offline ? t(hass, "common.offline") : undefined,
    };
    if (size === "small") return this._small(head);
    const row = line({
      ...head,
      control: onOff(this._power),
      onOpen: this._open,
    });
    if (offline || !this._dims()) return tile(row);
    return tile(
      html`${row}
      ${slider({
        bar: this._bar,
        label: t(hass, "light_detail.lamp_brightness", { name }),
        text: on || this._bar.value ? undefined : t(hass, "light_row.off"),
        hold: this._hold,
      })}`,
      { cls: "pb-3" },
    );
  }

  private _small({
    name,
    icon,
    lit,
    second,
    offline,
  }: {
    name: string;
    icon: string;
    lit: boolean;
    second: string;
    offline?: string;
  }): TemplateResult {
    return html`<div class="min-h-[120px] rounded-box bg-card px-3 pb-2.5 pt-3">
      <div class="flex h-12 items-center justify-between">
        <fib-icon
          class="size-[26px] [--mdc-icon-size:26px] ${lit ? "text-mint" : "text-muted"}"
          icon=${icon}
        ></fib-icon>
        ${offline ? "" : onOff(this._power)}
      </div>
      <button
        type="button"
        class="mt-1.5 block min-h-11 w-full cursor-pointer rounded-box text-left"
        @click=${this._open}
      >
        <span
          class="${type.name} block text-ink hyphens-auto [overflow-wrap:anywhere]"
          >${name}</span
        >
        <span
          class=${cx(type.small, "block [overflow-wrap:anywhere]", offline ? "text-orange" : "text-muted")}
          >${offline ?? second}</span
        >
      </button>
    </div>`;
  }

  getGridOptions(): {
    columns: number | string;
    rows: string;
    min_columns?: number;
  } {
    return this.config?.size === "small"
      ? { columns: 6, rows: "auto", min_columns: 3 }
      : super.getGridOptions();
  }
}
