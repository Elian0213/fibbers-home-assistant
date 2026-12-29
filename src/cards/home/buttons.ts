/* Buttons that choose, start or turn off something.
 *
 *   type: custom:fibbers-buttons
 *   show: 6                         # the first six, and a button for the rest
 *   buttons:
 *     - { name: Cozy fire, icon: solar:fire-bold-duotone, entity: scene.cozy_fire }
 *     - { name: Warm, tap_action: {…}, active_when: { entity: …, state: "on" } }
 *     - { name: Everything off, confirm: true, targets: { lights: […], media_off: […] } }
 *
 *   entity: input_select.station    # or the options of a select
 *   player: media_player.kitchen    # what plays them, for "playing" in the window */
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { AskFirst, askRow } from "@/foundation/ask";
import { button, choice, type Option } from "@/foundation/button";
import { missing } from "@/foundation/status";
import { openStations } from "@cards/inputs/stations-window";
import { activatedAt } from "@cards/lights/room-window";
import { runAction, type ActionConfig } from "@shared/actions";
import { t } from "@shared/i18n";
import { timeOfDay } from "@shared/time";
import { friendlyName } from "@shared/util";
import type {
  HomeAssistant,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";

import { HomeCard } from "./home-card";
import { activeOf, activeWords, idsOf, turnOff, type Targets } from "./targets";

const UNDO_MS = 12_000;
const SELECTS = ["input_select", "select"];

/** One button; the shortcuts of the remote are the same. */
interface ButtonConfig {
  name?: string;
  icon?: string;
  /** A scene, or something to switch. */
  entity?: string;
  tap_action?: ActionConfig;
  active_when?: { entity: string; state?: string };
  /** Ask first: it takes a second tap. */
  confirm?: boolean;
  /** What it turns off. That can be undone. */
  targets?: Targets;
}

interface ButtonsConfig extends LovelaceCardConfig {
  buttons?: ButtonConfig[];
  entity?: string;
  player?: string;
  show?: number;
}

const SCHEMA = [
  {
    name: "buttons",
    selector: {
      object: {
        multiple: true,
        label_field: "name",
        description_field: "entity",
        fields: {
          name: { label: "Name", selector: { text: {} } },
          icon: { label: "Icon", selector: { icon: {} } },
          entity: { label: "Entity", selector: { entity: {} } },
          tap_action: { label: "Tap action", selector: { ui_action: {} } },
          active_when: { label: "Active when", selector: { object: {} } },
          confirm: { label: "Ask first", selector: { boolean: {} } },
          targets: { label: "Turns off", selector: { object: {} } },
        },
      },
    },
  },
  { name: "entity", selector: { entity: { domain: SELECTS } } },
  { name: "player", selector: { entity: { domain: "media_player" } } },
  { name: "show", selector: { number: { min: 1, mode: "box" } } },
];

const isScene = ({ entity, tap_action: tap }: ButtonConfig): boolean =>
  !tap && !!entity?.startsWith("scene.");

@registerCard(
  "fibbers-buttons",
  "Fibbers Buttons",
  "Buttons that choose a mood or a station, start something, or turn it off.",
  {
    docs: "cards-home-buttons",
    suggest: (_hass, id) =>
      SELECTS.includes(id.split(".")[0]) ? { entity: id } : null,
  },
)
export class FibbersButtons extends HomeCard<ButtonsConfig> {
  @state() private _all = false;

  /** The buttons that just turned things off, and when. */
  @state() private _done = new Map<string, string>();

  private _ask = new AskFirst(this);

  private _timers = new Map<string, ReturnType<typeof setTimeout>>();

  static getStubConfig(
    hass: HomeAssistant,
    entities: string[],
    others: string[],
  ): ButtonsConfig {
    const scenes = [...entities, ...others]
      .filter((id) => id.startsWith("scene.") && hass.states[id])
      .slice(0, 3);
    const found = scenes.length ? scenes : ["scene.example"];
    return {
      type: "custom:fibbers-buttons",
      buttons: found.map((entity) => ({ entity })),
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  protected problem({
    buttons,
    entity,
    show,
  }: ButtonsConfig): string | undefined {
    if (entity) {
      if (!SELECTS.includes(entity.split(".")[0]))
        return "entity must be an input_select or a select";
    } else if (!Array.isArray(buttons) || !buttons.length)
      return "buttons must be a list, or set entity";
    if (show != null && !(Number.isInteger(show) && show > 0))
      return "show must be a whole number above 0";
    return undefined;
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._timers.forEach((timer) => clearTimeout(timer));
    this._timers.clear();
    this._done = new Map();
  }

  protected watched(): string[] {
    const { buttons = [], entity, player } = this.config;
    return [
      entity,
      player,
      ...buttons.flatMap((b) => [
        b.entity,
        b.active_when?.entity,
        ...idsOf(b.targets ?? {}),
      ]),
    ].filter((id): id is string => !!id);
  }

  protected content(): TemplateResult {
    return this.config.entity ? this._select() : this._buttons();
  }

  // --- the options of a select -------------------------------------------------

  private _select(): TemplateResult {
    const { hass } = this;
    const { entity = "", player, show } = this.config;
    const st = hass?.states[entity];
    if (hass && !st) return missing(hass, entity, "entity");
    const options: string[] = st?.attributes.options ?? [];
    const few = options.length <= 4;
    const shown = show && show < options.length ? show : options.length;
    return choice(
      options.slice(0, shown).map((option) => ({
        label: option,
        on: option === st?.state,
        onTap: () =>
          hass?.callService(entity.split(".")[0], "select_option", {
            entity_id: entity,
            option,
          }),
      })),
      {
        label: friendlyName(st, entity),
        beside: !few,
        grid: few ? "grid-cols-3" : "grid-cols-2 @min-[640px]:grid-cols-3",
        last:
          shown < options.length
            ? button(
                t(hass, "buttons.all", { n: options.length }),
                () => hass && openStations(hass, entity, player),
                { tall: true, outline: true },
              )
            : undefined,
      },
    );
  }

  // --- buttons ------------------------------------------------------------------

  private _name({ name, entity }: ButtonConfig): string {
    return (
      name ?? (entity ? friendlyName(this.hass?.states[entity], entity) : "")
    );
  }

  private _tap(one: ButtonConfig): void {
    const { hass } = this;
    const { entity, tap_action: tap, targets } = one;
    if (!hass) return;
    if (targets) this._turnOff(one, targets);
    else if (tap) runAction(tap, hass, this, entity);
    else if (entity) {
      const [domain] = entity.split(".");
      const starts = domain === "scene" || domain === "script";
      hass.callService(
        starts ? domain : "homeassistant",
        starts ? "turn_on" : "toggle",
        { entity_id: entity },
      );
    }
  }

  /** Whether it's on; nothing for a button that only starts something. */
  private _on(one: ButtonConfig, last?: string): boolean | undefined {
    const { active_when: when, entity } = one;
    if (when)
      return this.hass?.states[when.entity]?.state === (when.state ?? "on");
    if (isScene(one)) return entity === last;
    if (!entity || one.tap_action || entity.startsWith("script."))
      return undefined;
    return this.hass?.states[entity]?.state === "on";
  }

  /** The scene that was started last. Nobody knows whether a lamp changed since. */
  private _lastScene(): string | undefined {
    const [last] = (this.config.buttons ?? [])
      .filter(isScene)
      .map(({ entity = "" }) => ({
        entity,
        at: activatedAt(this.hass?.states[entity]),
      }))
      .sort((a, b) => b.at - a.at);
    return last?.at ? last.entity : undefined;
  }

  private _buttons(): TemplateResult {
    const { buttons = [], show } = this.config;
    const scenes = buttons.every(isScene);
    const plain = buttons.filter((b) => !b.confirm);
    const last = this._lastScene();
    const shown =
      show && show < plain.length && !this._all ? plain.slice(0, show) : plain;
    const options = shown.map((one): Option => ({
      label: this._name(one),
      icon: one.icon ?? (scenes ? "solar:palette-bold-duotone" : undefined),
      on: this._on(one, last),
      onTap: () => this._tap(one),
    }));
    return html`<div class="grid grid-cols-1 gap-2">
      ${
        options.length
          ? choice(options, {
              beside: !scenes,
              grid: scenes
                ? "grid-cols-3 @max-[260px]:grid-cols-2 @min-[640px]:grid-cols-6"
                : "grid-cols-2 @min-[640px]:grid-cols-4",
            })
          : nothing
      }
      ${show && show < plain.length ? this._more(plain.length, scenes) : nothing}
      ${buttons.filter((b) => b.confirm).map((one) => this._asking(one))}
    </div>`;
  }

  private _more(n: number, scenes: boolean): TemplateResult {
    const all = scenes ? "buttons.all_moods" : "buttons.all";
    return button(
      this._all ? t(this.hass, "buttons.less") : t(this.hass, all, { n }),
      () => {
        this._all = !this._all;
      },
      { outline: true },
    );
  }

  // --- the ones that ask first -----------------------------------------------------

  private _asking(one: ButtonConfig): TemplateResult {
    const { hass } = this;
    const name = this._name(one);
    const at = this._done.get(name);
    const { targets } = one;
    let second: string | undefined;
    if (at) second = t(hass, "buttons.turned_off_at", { time: at });
    else if (targets) second = activeWords(hass, activeOf(hass, targets));
    return askRow(this._ask, name, {
      name,
      question: t(hass, "buttons.ask", { name }),
      icon: one.icon ?? "solar:power-bold-duotone",
      second,
      run: () => this._tap(one),
      control: at
        ? button(t(hass, "common.undo"), () => this._undo(name), { cls: "" })
        : undefined,
    });
  }

  // One scene per button, so they don't pile up.
  private _scene = (name: string): string =>
    `fibbers_undo_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;

  private async _turnOff(one: ButtonConfig, targets: Targets): Promise<void> {
    const { hass } = this;
    const active = activeOf(hass, targets);
    if (!hass || !idsOf(active).length) return;
    const name = this._name(one);
    await turnOff(hass, active, this._scene(name));
    this._forget(name);
    this._done = new Map(this._done).set(name, timeOfDay(hass, new Date()));
    this._timers.set(
      name,
      setTimeout(() => this._forget(name), UNDO_MS),
    );
  }

  private _undo(name: string): void {
    this.hass?.callService("scene", "turn_on", {
      entity_id: `scene.${this._scene(name)}`,
    });
    this._forget(name);
  }

  private _forget(name: string): void {
    clearTimeout(this._timers.get(name));
    this._timers.delete(name);
    const done = new Map(this._done);
    done.delete(name);
    this._done = done;
  }
}
