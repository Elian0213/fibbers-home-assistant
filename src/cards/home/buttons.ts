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
import { inEditor } from "@core/in-editor";
import { AskFirst, askRow } from "@/foundation/ask";
import { button, choice, type Option } from "@/foundation/button";
import { line, surface } from "@/foundation/row";
import { missing, status } from "@/foundation/status";
import { activatedAt } from "@cards/lights/lamps";
import { runAction, type ActionConfig } from "@shared/actions";
import { t } from "@shared/i18n";
import { timeOfDay } from "@shared/time";
import { friendlyName } from "@shared/util";
import type {
  HomeAssistant,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import { openStations } from "./stations-window";

import { HomeCard } from "./home-card";
import {
  activeOf,
  activeWords,
  idsOf,
  type Targets,
  targetsProblem,
  turnOff,
  undoId,
} from "./targets";

const UNDO_MS = 12_000;
const SETTLE_MS = 2000; // until every state is in after turning off
const SELECTS = ["input_select", "select"];

/** One button; the shortcuts of the remote are the same. */
export interface ButtonConfig {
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
  /** With `confirm` or `targets`: the second line, instead of what goes off. */
  secondary?: string;
}

interface ButtonsConfig extends LovelaceCardConfig {
  /** Two beside each other, also for moods. */
  columns?: 2;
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
          secondary: { label: "Second line", selector: { text: {} } },
        },
      },
    },
  },
  { name: "entity", selector: { entity: { domain: SELECTS } } },
  { name: "player", selector: { entity: { domain: "media_player" } } },
  { name: "show", selector: { number: { min: 1, mode: "box" } } },
  { name: "columns", selector: { number: { min: 2, max: 2, mode: "box" } } },
];

const isScene = ({ entity, tap_action: tap }: ButtonConfig): boolean =>
  !tap && !!entity?.startsWith("scene.");

// One or two take all the room there is.
const FEW: Record<number, string> = { 1: "grid-cols-1", 2: "grid-cols-2" };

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
  @state() private _done = new Map<
    number,
    { at: string; since: number; undo: boolean }
  >();

  /** The buttons that are turning things off right now. */
  private _going = new Set<number>();

  private _ask = new AskFirst(this);

  private _timers = new Map<number, ReturnType<typeof setTimeout>>();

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
    columns,
  }: ButtonsConfig): string | undefined {
    if (entity) {
      if (!SELECTS.includes(entity.split(".")[0]))
        return "entity must be an input_select or a select";
    } else if (!Array.isArray(buttons) || !buttons.length)
      return "buttons must be a list, or set entity";
    if (columns != null && columns !== 2) return "columns must be 2";
    if (show != null && !(Number.isInteger(show) && show > 0))
      return "show must be a whole number above 0";
    return (entity ? [] : (buttons ?? []))
      .map((b) => (b ? targetsProblem(b.targets ?? {}) : "a button is empty"))
      .find(Boolean);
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
    // Without a choice yet it can still be made.
    if (st?.state === "unavailable")
      return status(hass, {
        kind: "offline",
        title: friendlyName(st, entity),
        text: t(hass, "common.offline"),
      });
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
        grid: few
          ? (FEW[options.length] ?? "grid-cols-3")
          : "grid-cols-2 @min-[640px]:grid-cols-3",
        last:
          shown < options.length
            ? button(
                t(hass, "buttons.all", { n: options.length }),
                () => {
                  if (hass && !inEditor(this))
                    openStations(hass, entity, player);
                },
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
    const { entity, tap_action: tap } = one;
    if (!hass) return;
    if (tap) runAction(tap, hass, this, entity);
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
    const plain = buttons.filter((b) => !b.confirm && !b.targets);
    const scenes = plain.every(isScene) && this.config.columns !== 2;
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
                : (FEW[options.length] ??
                  "grid-cols-2 @min-[640px]:grid-cols-4"),
            })
          : nothing
      }
      ${show && show < plain.length ? this._more(plain.length, scenes) : nothing}
      ${buttons.map((one, i) =>
        one.confirm || one.targets ? this._asRow(one, i) : nothing,
      )}
    </div>`;
  }

  private _more(n: number, scenes: boolean): TemplateResult {
    const all = scenes ? "buttons.all_moods" : "buttons.all";
    return button(
      this._all ? t(this.hass, "buttons.less") : t(this.hass, all, { n }),
      () => {
        this._all = !this._all;
      },
      { outline: true, expanded: this._all },
    );
  }

  // --- the ones that ask first or turn things off -----------------------------------

  private _asRow(one: ButtonConfig, i: number): TemplateResult {
    const { hass } = this;
    const name = this._name(one);
    const done = this._done.get(i);
    const { targets, secondary } = one;
    let second = secondary;
    if (done) second = t(hass, "buttons.turned_off_at", { time: done.at });
    else if (!second && targets)
      second = activeWords(hass, activeOf(hass, targets));
    const run = (): void => {
      if (targets) this._turnOff(name, i, targets);
      else this._tap(one);
    };
    const row = {
      name,
      icon: one.icon ?? "solar:power-bold-duotone",
      second,
      control: done?.undo
        ? button(t(hass, "common.undo"), () => this._undo(name, i), { cls: "" })
        : undefined,
    };
    return one.confirm
      ? askRow(this._ask, String(i), {
          ...row,
          question: t(hass, "buttons.ask", { name }),
          run,
        })
      : surface(line({ ...row, arrow: false, onOpen: run }));
  }

  private async _turnOff(
    name: string,
    i: number,
    targets: Targets,
  ): Promise<void> {
    const { hass } = this;
    const active = activeOf(hass, targets);
    // A second tap right away would keep the states of after the first.
    const done = this._done.get(i);
    const again = done && Date.now() - done.since < SETTLE_MS;
    if (!hass || !idsOf(active).length || this._going.has(i) || again) return;
    this._going.add(i);
    const undo = await turnOff(hass, active, undoId(name, i)).finally(() =>
      this._going.delete(i),
    );
    this._forget(i);
    if (!this.isConnected) return;
    this._done = new Map(this._done).set(i, {
      at: timeOfDay(hass, new Date()),
      since: Date.now(),
      undo,
    });
    this._timers.set(
      i,
      setTimeout(() => this._forget(i), UNDO_MS),
    );
  }

  private _undo(name: string, i: number): void {
    this.hass?.callService("scene", "turn_on", {
      entity_id: `scene.${undoId(name, i)}`,
    });
    this._forget(i);
  }

  private _forget(i: number): void {
    clearTimeout(this._timers.get(i));
    this._timers.delete(i);
    const done = new Map(this._done);
    done.delete(i);
    this._done = done;
  }
}
