// One lamp or a whole room: the name, how many are on, a switch, and a slider while one is on.
// The name opens the window of the room.
import { LitElement, html, css, nothing, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { SlideBar, slider } from "@/foundation/slider";
import { missing } from "@/foundation/states";
import { noAnswer, onOff, Toggle } from "@/foundation/switch";
import { type } from "@/foundation/type";
import { updateWindow } from "@/foundation/window";
import { setLightBrightness } from "@shared/actions";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { longPress } from "@shared/gestures";
import { isUnavail, brightnessPct, isLight, pickEntity } from "@shared/util";
import { cx } from "@/foundation/variants";
import type {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";

import { openRoom } from "./room-window";

const EDITOR_SCHEMA = [
  { name: "entity", selector: { entity: { domain: "light" } } },
  {
    name: "entities",
    selector: { entity: { domain: "light", multiple: true } },
  },
  { name: "name", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  {
    name: "scenes",
    selector: { entity: { domain: "scene", multiple: true } },
  },
];

/** Aggregate state derived from the group's members. */
interface GroupState {
  on: number;
  total: number;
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
  scenes?: string[];
}

@registerCard(
  "fibbers-light-group",
  "Fibbers Light Group",
  "One lamp or a whole room: a switch, and a slider while a light is on.",
  {
    docs: "cards-rooms-lights-scenes-light-group",
    suggest: (hass, id) =>
      isLight(id) && Array.isArray(hass.states[id]?.attributes.entity_id)
        ? { entity: id }
        : null,
  },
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
    name: () => this._name(),
    current: () => this._state().on > 0,
    set: (on) =>
      this.hass?.callService("light", on ? "turn_on" : "turn_off", {
        entity_id: this._target(),
      }),
    failed: () => noAnswer(this.hass, this._name()),
  });

  private _loggedGhosts = false;

  // Holding the bar still opens the room instead of setting a level.
  private _hold = longPress(() => {
    this._bar.pointer.abort();
    this._open();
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
    const light = pickEntity("light", entities, entitiesFallback, "");
    return {
      type: "custom:fibbers-light-group",
      entities: light ? [light] : [],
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

  /** Its window has to hear of the new states, also on a page without the menu bar. */
  updated(): void {
    if (this.hass) updateWindow(this.hass);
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
    if (!st) return [];
    // A lamp of its own has no members: it's the only one.
    if (!Array.isArray(st.attributes.entity_id)) return [st.entity_id];
    const ids: string[] = st.attributes.entity_id;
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
        pct: 0,
        levels: [],
        mixed: false,
        allOff: true,
      };
    let on = 0;
    let avail = 0;
    const levels: number[] = [];
    members.forEach((id) => {
      const st = hass.states[id];
      if (isUnavail(st)) return;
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
      pct,
      levels,
      mixed: Math.max(...levels) - Math.min(...levels) > 2,
      allOff: avail === 0,
    };
  }

  private _secondary(s: GroupState): string {
    const hl = this.hass;
    if (s.allOff) return t(hl, "light_group.offline");
    if (s.on === 0) return t(hl, "light_group.off");
    const base =
      s.total === 1
        ? t(hl, "light_row.on")
        : t(hl, "room.state_count", { on: s.on, total: s.total });
    return base;
  }

  private _open(): void {
    const { entity, entities, members, scenes } = this.config;
    if (this.hass)
      openRoom(this.hass, {
        name: this._name(),
        entity,
        entities: members ?? entities,
        scenes,
      });
  }

  render(): TemplateResult {
    if (!this.config) return html``;
    const { hass } = this;
    const { entity, entities } = this.config;
    const gone =
      hass && (entities ?? [entity ?? ""]).find((id) => !hass.states[id]);
    if (gone) return missing(hass, gone, entities ? "entities" : "entity");
    const s = this._state();
    const name = this._name();
    const lit = s.on > 0;
    let ink = "text-ink2";
    if (s.allOff) ink = "font-semibold text-amber";
    else if (lit) ink = "text-accenttx";
    return html`<div
      class=${cx(
        "rounded-[20px] border p-[14px]",
        lit ? "border-accent bg-accentbg" : "border-line bg-card",
      )}
    >
      <div class="flex items-center gap-[12px]">
        <button
          type="button"
          class="flex min-h-[48px] min-w-0 flex-1 cursor-pointer items-center gap-[12px] rounded-[10px] text-left"
          @click=${() => this._open()}
        >
          <span
            class=${cx(
              "flex h-[44px] w-[44px] flex-none items-center justify-center rounded-[14px]",
              lit ? "bg-card text-accent" : "bg-card2 text-ink2",
            )}
          >
            <fib-icon
              class="h-[26px] w-[26px] [--mdc-icon-size:26px]"
              icon=${this.config.icon || "solar:lightbulb-bold-duotone"}
            ></fib-icon>
          </span>
          <span class="min-w-0">
            <span
              class="${type.name} block text-ink hyphens-auto [overflow-wrap:anywhere]"
              >${name}</span
            >
            <span class="${type.small} ${ink} block [overflow-wrap:anywhere]"
              >${this._secondary(s)}</span
            >
          </span>
        </button>
        ${s.allOff ? nothing : onOff(this._power)}
      </div>
      ${
        lit
          ? html`<div class="mt-[12px]">
              ${slider({
                bar: this._bar,
                label: t(hass, "light_detail.lamp_brightness", { name }),
                hold: this._hold,
              })}
            </div>`
          : nothing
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
