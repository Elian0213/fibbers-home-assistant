/* A master light control, heavier than a row: card surface, room icon, a switch, and a
 * slider for the brightness of the group (or an `entities` list), with a mark per lit lamp
 * at its own level. The name, or holding the slider, opens the window with the lamps. */
import { LitElement, html, css, nothing, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { line } from "@/foundation/row";
import { SlideBar, slider } from "@/foundation/slider";
import { noAnswer, onOff, Toggle } from "@/foundation/switch";
import { setLightBrightness } from "@shared/actions";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { longPress } from "@shared/ui";
import {
  isUnavail,
  brightnessPct,
  isLight,
  moreInfo,
  pickEntity,
} from "@shared/util";
import { cx } from "@shared/variants";
import type {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";

const EDITOR_SCHEMA = [
  { name: "entity", selector: { entity: { domain: "light" } } },
  {
    name: "entities",
    selector: { entity: { domain: "light", multiple: true } },
  },
  { name: "name", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
];

/** Aggregate state derived from the group's members. */
interface GroupState {
  on: number;
  total: number;
  off: number;
  pct: number;
  /** Brightness of each lit member that reports one. */
  levels: number[];
  mixed: boolean;
  allOff: boolean;
}

/** YAML/editor config accepted by `fibbers-light-group`. Unknown keys (e.g. the
 * retired `expanded`/`show_scenes`) are ignored. */
interface LightGroupConfig extends LovelaceCardConfig {
  entity?: string;
  entities?: string[];
  members?: string[];
  name?: string;
  icon?: string;
}

/**
 * fibbers-light-group — a master light control, heavier than a row: card surface,
 * room icon, a switch and a slider. Tapping the name opens the window with the lamps.
 */
@registerCard(
  "fibbers-light-group",
  "Fibbers Light Group",
  "Master light control — power toggle and one brightness bar for the whole group; hold the bar for the lamps.",
)
export class FibbersLightGroup extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: LightGroupConfig;

  private _bar = new SlideBar(this, {
    current: () => this._state().pct,
    commit: (pct) =>
      setLightBrightness(this.hass, this._target(), Math.round(pct)),
    keyStep: 5,
  });

  // Any lamp on: all off. All off: all on.
  private _power = new Toggle(this, {
    name: () => t(this.hass, "light_group.toggle"),
    current: () => this._state().on > 0,
    set: (on) =>
      this.hass?.callService("light", on ? "turn_on" : "turn_off", {
        entity_id: this._target(),
      }),
    failed: () => noAnswer(this.hass, this._name()),
  });

  private _loggedGhosts = false;

  // Holding the bar still opens the lamp sheet instead of setting a level.
  private _hold = longPress(() => {
    this._bar.pointer.abort();
    this._moreInfo();
  });

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
      }
    `,
  ];

  static getStubConfig(
    _hass: HomeAssistant,
    entities: string[],
    entitiesFallback: string[],
  ): LightGroupConfig {
    return {
      type: "custom:fibbers-light-group",
      entities: [
        pickEntity("light", entities, entitiesFallback, "light.example"),
      ],
      name: "Lights",
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** Validate + store the config; throws on a missing group/entities so the editor surfaces it. */
  setConfig(config: LightGroupConfig): void {
    if (!config || (!config.entity && !Array.isArray(config.entities))) {
      throw new Error(
        "fibbers-light-group: `entity` (a group) or `entities` is required",
      );
    }
    if (this.config) this._bar.settle();
    this.config = config;
    this._loggedGhosts = false;
  }

  /** A bar that was held doesn't open anything any more. */
  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._hold.up();
  }

  /** The group entity when there is one, else its lamps. */
  private _target(): string | string[] {
    return this.config.entity || this._members();
  }

  private _name(): string {
    return this.config.name || t(this.hass, "light_group.default_name");
  }

  // Member ids: explicit `members`/`entities`, else the group's own members with
  // ghost ids (no state object — e.g. a stale Hue entry) skipped, not counted.
  private _members(): string[] {
    const cfg = this.config;
    if (Array.isArray(cfg.members)) return cfg.members.filter(isLight);
    if (Array.isArray(cfg.entities)) return cfg.entities.filter(isLight);
    const st = cfg.entity && this.hass && this.hass.states[cfg.entity];
    const ids: string[] =
      (st && st.attributes && st.attributes.entity_id) || [];
    const live = ids.filter((id) => this.hass && this.hass.states[id]);
    if (!this._loggedGhosts && live.length !== ids.length) {
      this._loggedGhosts = true;
      console.debug(
        `fibbers-light-group: skipped ${ids.length - live.length} member(s) of ${cfg.entity} with no state object`,
      );
    }
    return live;
  }

  // Aggregate: how many on, average brightness, whether they differ (mixed).
  private _state(): GroupState {
    const { hass } = this;
    const members = this._members();
    if (!this.config || !hass || !members.length)
      return {
        on: 0,
        total: 0,
        off: 0,
        pct: 0,
        levels: [],
        mixed: false,
        allOff: true,
      };
    let on = 0;
    let avail = 0;
    let off = 0;
    const levels: number[] = [];
    members.forEach((id) => {
      const st = hass.states[id];
      if (isUnavail(st)) {
        off += 1;
        return;
      }
      avail += 1;
      if (st.state === "on") {
        on += 1;
        // Only members that report a brightness feed the average; an on/off
        // member would otherwise count as 100%.
        if (st.attributes.brightness != null) levels.push(brightnessPct(st));
      }
    });
    let pct = on ? 100 : 0;
    if (levels.length)
      pct = Math.round(levels.reduce((a, b) => a + b, 0) / levels.length);
    return {
      on,
      total: members.length,
      off,
      pct,
      levels,
      mixed: Math.max(...levels) - Math.min(...levels) > 2,
      allOff: avail === 0,
    };
  }

  private _secondary(s: GroupState): string {
    const hl = this.hass;
    if (s.on === 0) return t(hl, "light_group.off");
    const base = t(hl, "light_group.state_count", {
      on: s.on,
      total: s.total,
      pct: s.mixed
        ? `${Math.min(...s.levels)}–${Math.max(...s.levels)}`
        : s.pct,
    });
    return s.off
      ? `${base} · ${t(hl, "light_group.offline_count", { off: s.off })}`
      : base;
  }

  // Tap-through on the tile: open the multi-lamp detail sheet, focused on the
  // first lit member (else the first), carrying the members as siblings.
  private _moreInfo(): void {
    const lights = this._members();
    if (!lights.length) return;
    const id =
      lights.find((l) => {
        const st = this.hass && this.hass.states[l];
        return !!st && st.state === "on";
      }) || lights[0];
    moreInfo(this, id, { siblings: lights, groupName: this.config.name });
  }

  render(): TemplateResult {
    if (!this.config) return html``;
    const hl = this.hass;
    const s = this._state();
    const name = this._name();
    return html`<div
      class="${cx(
        "rounded-[20px] border px-4 pt-1",
        s.allOff ? "pb-1" : "pb-4",
        s.on > 0 ? "fib-lit" : "border-line bg-card",
      )}"
    >
      ${line({
        name,
        icon: this.config.icon || "solar:lightbulb-bold-duotone",
        lit: s.on > 0,
        second: this._secondary(s),
        offline: s.allOff ? t(hl, "light_group.offline") : undefined,
        control: onOff(this._power),
        onOpen: () => this._moreInfo(),
      })}
      ${
        s.allOff
          ? nothing
          : slider({
              bar: this._bar,
              label: name,
              marks: s.mixed ? s.levels : [],
              hold: this._hold,
            })
      }
    </div>`;
  }

  getCardSize(): number {
    return 2;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
