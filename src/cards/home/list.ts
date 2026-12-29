/* Rows. What is on the right follows the entity: a number, a word, a switch or a time.
 *
 *   type: custom:fibbers-list
 *   show: 5                                       # the first five, and a button for the rest
 *   rows:
 *     - { entity: sensor.kitchen_temperature }
 *     - { entity: input_boolean.guests, confirm: true }
 *     - { entity: input_number.fade, control: stepper }
 *     - { domain: automation }
 *     - { kind: alarm, time: input_datetime.alarm, enable: input_boolean.alarm }
 *     - { kind: needs_you, checks: [{ type: low_battery }] }
 *     - { kind: backup, entity: sensor.last_backup }
 *     - { kind: bank }                            # a bank that asks for an approval
 *     - { window: bills }                         # a finance window
 *
 *   columns: 2                                    # tiles beside each other
 *   filters: [{ domain: light, state: unavailable }]     # or every entity that fits */
import { html, nothing, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { inEditor } from "@core/in-editor";
import { AskFirst } from "@/foundation/ask";
import { button } from "@/foundation/button";
import { bar, dotBar } from "@/foundation/bars";
import {
  line,
  row,
  type RowOptions,
  rows,
  surface,
  tile,
} from "@/foundation/row";
import { status } from "@/foundation/status";
import { entityToggles, onOff } from "@/foundation/switch";
import { type } from "@/foundation/type";
import { approvals, bankSensors } from "@cards/finance/lib/bank-sensors";
import { readDayBudget } from "@cards/finance/lib/day-budget";
import { DAY_BUDGET as PLAN } from "@cards/finance/lib/period-names";
import type { DialogKind, DialogSpec } from "@cards/finance/lib/dialog";
import { openFinanceDialog } from "@cards/finance/lib/dialog-body";
import { dayMonth } from "@cards/finance/lib/format";
import { savingsDialog } from "@cards/finance/lib/savings";
import { billsWindow, comingInWindow } from "@cards/finance/lib/windows";
import { runAction } from "@shared/actions";
import { langOf, t } from "@shared/i18n";
import { stateWords } from "@shared/state-words";
import { agoText, clockTime, timeOfDay } from "@shared/time";
import {
  areaOf,
  capital,
  fmtState,
  friendlyName,
  isUnavail,
  moreInfo,
  navigate,
} from "@shared/util";
import type { HassEntity, LovelaceCardEditor } from "@/types/home-assistant";
import {
  type AlarmConfig,
  alarmTexts,
  alarmWarning,
  labelled,
} from "./alarm-config";
import { openAlarm } from "./alarm-window";
import { openStations } from "./stations-window";
import {
  type AlertItem,
  byKind,
  batteryName,
  excludePattern,
  findItems,
  kindsOf,
} from "./alert-items";
import { openNeedsYou } from "./attention-window";
import { automationCount, openAutomations } from "./automations-window";
import { compileFilters, type EntityFilter, matches } from "./entities-filter";

import { HomeCard } from "./home-card";
import {
  type FinanceWindow,
  LIST_SCHEMA,
  type ListConfig,
  type RowConfig,
  rowProblem,
} from "./list-config";
import { dims, lampsNow, lampsOf, lampsText } from "../lights/lamps";
import { openLights } from "../lights/light-window";
import { NumberOf } from "./number";
import { NUMBERS, withUnit } from "./number-math";

const SWITCHES = [
  "input_boolean",
  "switch",
  "automation",
  "script",
  "light",
  "fan",
];
const SELECTS = ["input_select", "select"];
const LOW = 20; // percent, of a battery

// The finance windows, beside each other where there is room.
const BESIDE =
  "@[720px]:grid @[720px]:grid-cols-3 @[720px]:gap-x-12 @[720px]:[&>li]:border-t-0";
const ALARM = "solar:alarm-bold-duotone";
// Home Assistant asks for the approval there; its own step has no address.
const BRIDGE = "/config/integrations/integration/fibbers_bridge";
// What is only there when something is wrong.
const HIDES = ["needs_you", "bank"];
const WRONG = "solar:danger-triangle-bold-duotone";
const CLASS_ICON: Record<string, string> = {
  battery: "solar:battery-low-bold-duotone",
  humidity: "solar:waterdrop-bold-duotone",
  motion: "solar:running-round-bold-duotone",
  occupancy: "solar:running-round-bold-duotone",
  temperature: "solar:temperature-bold-duotone",
  timestamp: "solar:calendar-bold-duotone",
};
const DOMAIN_ICON: Record<string, string> = {
  automation: "solar:bolt-bold-duotone",
  input_boolean: "solar:power-bold-duotone",
  input_datetime: "solar:clock-circle-bold-duotone",
  light: "solar:lightbulb-bold-duotone",
  media_player: "solar:speaker-bold-duotone",
  switch: "solar:socket-bold-duotone",
};
const WINDOW_ICON: Record<FinanceWindow, string> = {
  savings: "solar:safe-square-bold-duotone",
  bills: "solar:bill-list-bold-duotone",
  coming_in: "solar:download-minimalistic-bold-duotone",
};

const domainOf = (id: string): string => id.split(".")[0];

const iconOf = (st: HassEntity): string =>
  st.attributes.icon ??
  (st.attributes.has_date ? CLASS_ICON.timestamp : undefined) ??
  CLASS_ICON[st.attributes.device_class ?? ""] ??
  DOMAIN_ICON[domainOf(st.entity_id)] ??
  "solar:widget-bold-duotone";

@registerCard(
  "fibbers-list",
  "Fibbers List",
  "Rows that show, switch or open something, or every entity that fits a filter.",
  {
    docs: "cards-home-list",
    suggest: (_hass, id) =>
      ["person", "input_datetime", ...SWITCHES].includes(domainOf(id))
        ? { rows: [{ entity: id }] }
        : null,
  },
)
export class FibbersList extends HomeCard<ListConfig> {
  /** Set by Home Assistant in its editor, where the card always shows. */
  @property({ type: Boolean }) preview = false;

  /** Read by Home Assistant: a hidden card stays connected, so it comes back by itself. */
  connectedWhileHidden = true;

  @state() private _all = false;

  private _filters: EntityFilter[] = [];

  private _exclude: EntityFilter[] = [];

  private _drawn: string[] = [];

  private _ask = new AskFirst(this);

  private _toggles = entityToggles(this);

  private _numbers = new Map<RowConfig, NumberOf>();

  static getStubConfig(): ListConfig {
    return { type: "custom:fibbers-list", rows: [{ domain: "automation" }] };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(LIST_SCHEMA);
  }

  protected problem({
    rows: own,
    filters,
    show,
    max,
  }: ListConfig): string | undefined {
    if (own == null && filters == null) return "set rows or filters";
    if (own != null && !Array.isArray(own)) return "rows must be a list";
    if (filters != null && !(Array.isArray(filters) && filters.length))
      return "filters must be a list with something in it";
    if ([show, max].some((n) => n != null && !(Number.isInteger(n) && n > 0)))
      return "show and max must be whole numbers above 0";
    return own?.map(rowProblem).find(Boolean);
  }

  setConfig(config: ListConfig): void {
    super.setConfig(config);
    config.rows?.forEach((r) => r.checks?.forEach(excludePattern));
    this._filters = compileFilters(config.filters, "filter");
    this._exclude = compileFilters(config.exclude, "exclude");
    this._numbers.clear();
  }

  // --- when it draws ------------------------------------------------------------

  /** What a row reads, also what a check looks at. */
  private _reads(one: RowConfig): string[] {
    const all = Object.values(this.hass?.states ?? {});
    const those = (fits: (st: HassEntity) => boolean): string[] =>
      all.filter(fits).map((st) => st.entity_id);
    if (one.domain)
      return those((st) => st.entity_id.startsWith("automation."));
    if (one.kind === "bank")
      return [
        ...bankSensors(this.hass, "last_sync"),
        ...bankSensors(this.hass, "valid_until"),
      ];
    if (one.kind === "needs_you")
      return those(
        ({ entity_id: id, attributes: a }) =>
          id.startsWith("light.") ||
          id.startsWith("update.") ||
          a.device_class === "battery" ||
          !!one.checks?.some((c) => c.entity === id),
      );
    const ids = [one.window && (one.entity ?? PLAN), ...Object.values(one)]
      .flat()
      .filter((v): v is string => typeof v === "string" && v.includes("."));
    // The lamps of a group too: each says how bright it is.
    return [
      ...ids,
      ...labelled(this.hass, one.lights_label as string | undefined),
      ...lampsOf(
        this.hass,
        ids.filter((id) => id.startsWith("light.")),
      ),
    ];
  }

  /** Also what it drew before: something that no longer fits has to go. */
  protected watched(): string[] {
    return [
      ...this._drawn,
      ...this._found().map((st) => st.entity_id),
      ...(this.config.rows ?? []).flatMap((one) => this._reads(one)),
    ];
  }

  /** The entities that fit `filters`. */
  private _found(): HassEntity[] {
    if (!this._filters.length) return [];
    const { sort, max } = this.config;
    const found = Object.values(this.hass?.states ?? {}).filter(
      (st) =>
        this._filters.some((f) => matches(st, f)) &&
        !this._exclude.some((f) => matches(st, f)),
    );
    const lang = langOf(this.hass);
    found.sort((a, b) =>
      sort === "last_changed"
        ? Date.parse(a.last_changed) - Date.parse(b.last_changed)
        : this._shownName(a).localeCompare(this._shownName(b), lang),
    );
    return max ? found.slice(0, max) : found;
  }

  /** A battery that shows how full it is has the name of its device. */
  private _shownName(st: HassEntity): string {
    const { secondary = "state" } = this.config;
    return this.hass && secondary === "state" && this._battery(st)
      ? batteryName(this.hass, st)
      : friendlyName(st);
  }

  private _items(): AlertItem[] {
    const { hass } = this;
    if (!hass) return [];
    return (this.config.rows ?? []).flatMap((one) =>
      one.kind === "needs_you" ? findItems(hass, one.checks ?? []) : [],
    );
  }

  /** Only about what needs you, and nothing does: no room and no gap. */
  protected willUpdate(): void {
    const own = this.config.rows ?? [];
    const hide =
      !this.preview &&
      !!this.hass &&
      !!own.length &&
      !this._filters.length &&
      own.every((one) => HIDES.includes(one.kind ?? "")) &&
      !this._items().length &&
      !this._banks().length;
    if (this.hidden === hide) return;
    this.hidden = hide;
    this.style.display = hide ? "none" : "";
    this.dispatchEvent(
      new CustomEvent("card-visibility-changed", {
        detail: { value: !hide },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Each connection that waits for someone at the bank. Only an admin can do that. */
  private _banks(): TemplateResult[] {
    const { hass } = this;
    if (!hass || !this.config.rows?.some((one) => one.kind === "bank"))
      return [];
    const many = bankSensors(hass, "last_sync").length > 1;
    return approvals(hass).map(({ bank, who, stopped, at }) => {
      const when = stopped ? "stopped" : "ends";
      const words = at
        ? t(hass, `alert.bank.${when}`, { date: dayMonth(hass, at) })
        : t(hass, "alert.bank.never");
      return status(hass, {
        kind: "bank",
        title: t(hass, "alert.bank.title"),
        text: many ? `${who || bank}: ${words}` : words,
        action: hass.user?.is_admin
          ? {
              label: t(hass, "alert.bank.approve"),
              run: () => {
                if (!inEditor(this)) navigate(BRIDGE);
              },
            }
          : undefined,
      });
    });
  }

  // --- the rows -------------------------------------------------------------------

  private _row(one: RowConfig): RowOptions[] {
    if (one.domain) return [this._automations(one)];
    if (one.window) return [this._finance(one, one.window)];
    if (one.kind === "alarm") return [this._alarm(one)];
    if (one.kind === "backup") return [this._backup(one)];
    if (one.kind === "needs_you") return this._needsYou(one);
    if (one.entity) return [this._entity(one, one.entity)];
    return [
      {
        name: one.name ?? "",
        icon: one.icon,
        second: this._second(one),
        onOpen: this._action(one),
      },
    ];
  }

  private _action(one: RowConfig): (() => void) | undefined {
    const { tap_action: tap, entity } = one;
    return tap && (() => runAction(tap, this.hass, this, entity));
  }

  private _second({
    secondary,
    secondary_entity: id,
  }: RowConfig): string | undefined {
    if (secondary) return secondary;
    const st = id ? this.hass?.states[id] : undefined;
    return st && fmtState(this.hass, st);
  }

  private _missing(one: RowConfig, id: string, option: string): RowOptions {
    return {
      name: one.name ?? id,
      icon: WRONG,
      tone: "text-orange",
      offline: t(this.hass, "common.missing_entity", { entity: id, option }),
    };
  }

  private _automations(one: RowConfig): RowOptions {
    const { hass } = this;
    const { all, off } = automationCount(hass);
    return {
      name: one.name ?? t(hass, "automation.title"),
      icon: one.icon ?? DOMAIN_ICON.automation,
      second:
        this._second(one) ??
        (off ? t(hass, "automation.off_count", { count: off }) : undefined),
      value: String(all),
      onOpen: this._action(one) ?? (() => hass && openAutomations(hass)),
    };
  }

  private _finance(one: RowConfig, window: FinanceWindow): RowOptions {
    const { hass } = this;
    const id = one.entity ?? PLAN;
    const st = hass?.states[id];
    if (hass && !st) return this._missing(one, id, "entity");
    const head = {
      name: one.name ?? t(hass, `money.links.${window}`),
      icon: one.icon ?? WINDOW_ICON[window],
      second: this._second(one),
    };
    if (st?.state === "unavailable")
      return { ...head, offline: t(hass, "common.not_available") };
    const plan = st && readDayBudget(st.attributes);
    if (!plan) return { ...head, second: t(hass, "money.state.unknown") };
    const open = (kind: DialogKind, spec: DialogSpec) => () =>
      openFinanceDialog(this, kind, spec);
    const opens = {
      savings: open("savings", savingsDialog(hass)),
      bills: open("bills", billsWindow(hass, plan, id)),
      coming_in: open("coming-in", comingInWindow(hass, id)),
    };
    return { ...head, onOpen: opens[window] };
  }

  private _alarm(one: RowConfig): RowOptions {
    const { hass } = this;
    const config = { ...one, type: "" } as unknown as AlarmConfig;
    const wrong = (["time", "enable"] as const).find(
      (option) => hass && config[option] && !hass.states[config[option]],
    );
    if (wrong) return this._missing(one, config[wrong]!, wrong);
    const name = one.name ?? t(hass, "alarm.title");
    if (isUnavail(hass?.states[config.time]))
      return {
        name,
        icon: one.icon ?? ALARM,
        tone: "text-orange",
        offline: t(hass, "common.not_available"),
      };
    const { on, time, second, days } = alarmTexts(hass, config);
    const warning = alarmWarning(hass, config);
    const own = warning ?? this._second(one);
    // It leads to a page with the switch, so it only says how it is, and always when.
    if (one.tap_action)
      return {
        name: own ? `${name} ${time}` : name,
        icon: one.icon ?? ALARM,
        lit: on,
        second:
          own ??
          (on
            ? [second, !second.includes(time) && time]
                .filter(Boolean)
                .join(", ")
            : t(hass, "alarm.off_at", { time, when: days })),
        attention: !!warning,
        onOpen: this._action(one),
      };
    return {
      name: `${name} ${time}`,
      icon: one.icon ?? ALARM,
      lit: on,
      second: own ?? second,
      attention: !!warning,
      control: config.enable
        ? onOff(this._toggles(config.enable, t(hass, "alarm.alarm_on")))
        : undefined,
      onOpen: () => hass && openAlarm(hass, config),
    };
  }

  private _backup(one: RowConfig): RowOptions {
    const { hass } = this;
    const id = one.entity ?? "";
    const st = hass?.states[id];
    if (hass && !st) return this._missing(one, id, "entity");
    const head = {
      name: one.name ?? t(hass, "backup.default_name"),
      icon: one.icon ?? "solar:server-bold-duotone",
      onOpen: this._action(one) ?? (() => moreInfo(this, id)),
    };
    if (hass && isUnavail(st))
      return { ...head, attention: true, second: t(hass, "backup.none") };
    const at = Date.parse(st?.state ?? "");
    const hours = (Date.now() - at) / 3.6e6;
    const result = hass?.states[one.result ?? ""]?.state ?? "";
    const failed = ["off", "failed", "error", "false"].includes(result);
    const next = hass?.states[one.next ?? ""];
    const parts = [
      failed && t(hass, "backup.failed"),
      Number.isNaN(at) ? st?.state : agoText(at, hass),
      !isUnavail(next) &&
        t(hass, "backup.next", {
          time: timeOfDay(hass, next!.state) || next!.state,
        }),
    ];
    return {
      ...head,
      second: this._second(one) ?? capital(parts.filter(Boolean).join(", ")),
      attention: failed || !(hours <= (one.stale_hours ?? 26)),
    };
  }

  private _clear(): RowOptions {
    return {
      name: t(this.hass, "alert.all_clear"),
      icon: "solar:check-circle-bold-duotone",
      lit: true,
    };
  }

  private _needsYou(one: RowConfig): RowOptions[] {
    const { hass } = this;
    const checks = one.checks ?? [];
    const found = hass ? byKind(findItems(hass, checks)) : [];
    if (!found.length || !hass) return this.preview ? [this._clear()] : [];
    const onOpen = (): void => openNeedsYou(hass, { checks });
    if (one.each)
      return found.map((item) => ({ ...this._thing(item), onOpen }));
    const n = found.length;
    return [
      {
        name: one.name ?? t(hass, "alert.need", { n, count: n }),
        icon: one.icon ?? WRONG,
        tone: "text-orange",
        second: capital(
          kindsOf(found)
            .map((kind) => t(hass, `alert.kind.${kind}`))
            .join(", "),
        ),
        bright: true,
        onOpen,
      },
    ];
  }

  private _thing({ kind, name, n, entity }: AlertItem): RowOptions {
    const { hass } = this;
    const since = Date.parse(hass?.states[entity]?.last_changed ?? "");
    const words = {
      battery: ["solar:battery-low-bold-duotone", "row_battery"],
      lamp: [
        "solar:lightbulb-bold-duotone",
        Number.isNaN(since) ? "row_offline" : "row_offline_since",
      ],
      updates: ["solar:refresh-circle-bold-duotone", "updates_available"],
      backup: ["solar:server-bold-duotone", "backup_old"],
    }[kind];
    const own = { updates: "alert.updates", backup: "alert.backup" };
    return {
      name: kind in own ? t(hass, own[kind as keyof typeof own]) : name,
      icon: words[0],
      tone: "text-orange",
      attention: true,
      second: t(hass, `alert.${words[1]}`, {
        n,
        count: n,
        ago: Number.isNaN(since) ? "" : agoText(since, hass),
      }),
    };
  }

  private _entity(one: RowConfig, id: string): RowOptions {
    const { hass } = this;
    const st = hass?.states[id];
    if (!st)
      return hass ? this._missing(one, id, "entity") : { name: one.name ?? id };
    const domain = domainOf(id);
    const name = one.name ?? friendlyName(st, id);
    const own = this._second(one);
    const action = this._action(one);
    const head: RowOptions = {
      name,
      icon: one.icon ?? iconOf(st),
      second: own,
      offline:
        st.state === "unavailable" ? t(hass, "common.offline") : undefined,
      onOpen:
        action ??
        (() =>
          moreInfo(this, id, {
            ...(one.name ? { name } : {}),
            ...(one.related ? { related: one.related } : {}),
          })),
    };
    if (head.offline) return { ...head, tone: "text-orange" };
    if (domain === "person") return this._person(head, st, !!action);
    if (one.control === "switch" || (SWITCHES.includes(domain) && !action))
      return this._switch(head, one, st, name);
    if (
      NUMBERS.includes(domain) &&
      one.control === "stepper" &&
      Number.isFinite(Number(st.state))
    )
      return {
        ...head,
        control: this._number(one, id).stepper(name),
        onOpen: undefined,
      };
    if (SELECTS.includes(domain))
      return {
        ...head,
        value: st.state,
        onOpen: action ?? (() => hass && openStations(hass, id, one.player)),
      };
    if (domain === "input_datetime") {
      const timeOnly = st.attributes.has_time && !st.attributes.has_date;
      return {
        ...head,
        value:
          (timeOnly && clockTime(hass, st.state)) || fmtState(hass, st) || "—",
      };
    }
    const value = this._figure(st);
    return {
      ...head,
      value,
      below: this._battery(st),
      second:
        own ??
        [areaOf(hass, id), value ? undefined : stateWords(hass, st)]
          .filter(Boolean)
          .join(", "),
    };
  }

  /** Home, Away or the zone. It has the first letter, as in the title. */
  private _person(
    head: RowOptions,
    st: HassEntity,
    arrow: boolean,
  ): RowOptions {
    const { hass } = this;
    const known: Record<string, string> = {
      home: "presence.home",
      not_home: "presence.away",
      unknown: "presence.unknown",
    };
    const key = known[st.state];
    return {
      ...head,
      letter: String(head.name).charAt(0).toLocaleUpperCase(),
      value: key ? t(hass, key) : st.state,
      quiet: true,
      arrow,
    };
  }

  private _switch(
    head: RowOptions,
    one: RowConfig,
    st: HassEntity,
    name: string,
  ): RowOptions {
    const id = st.entity_id;
    const toggle = this._toggles(id, name);
    const { on, busy, press } = toggle;
    const place = String(this.config.rows?.indexOf(one));
    const asks = this._ask.asks(place);
    return {
      ...head,
      ...(domainOf(id) === "light" ? this._light(head, one, id) : {}),
      name: one.confirm
        ? html`<span role="status"
            >${asks ? t(this.hass, "buttons.ask", { name }) : name}</span
          >`
        : name,
      lit: on,
      tone: asks ? "text-orange" : undefined,
      control: onOff({
        on,
        busy,
        name,
        press: one.confirm ? () => this._ask.tap(place, press) : press,
      }),
    };
  }

  /** A light says how bright it is, with a bar, and its name opens the window of the lights. */
  private _light(
    { second }: RowOptions,
    one: RowConfig,
    id: string,
  ): Partial<RowOptions> {
    const { hass } = this;
    const lamps = lampsOf(hass, [id]);
    const { on, pct } = lampsNow(hass, lamps);
    return {
      second: second ?? lampsText(hass, lamps),
      below:
        on && pct != null && dims(hass, lamps)
          ? html`<span class="mt-1.5 block">${dotBar(pct / 100)}</span>`
          : undefined,
      onOpen:
        this._action(one) ??
        (() =>
          hass &&
          openLights(hass, {
            name: one.name ?? friendlyName(hass.states[id], id),
            entity: id,
          })),
    };
  }

  /** How full a battery is; nothing for anything else. */
  private _battery({
    state: level,
    attributes,
  }: HassEntity): TemplateResult | undefined {
    const pct = Number(level);
    if (attributes.device_class !== "battery" || !Number.isFinite(pct))
      return undefined;
    return html`<span class="mt-1.5 block"
      >${bar(pct / 100, pct < LOW ? "orange" : "bar")}</span
    >`;
  }

  private _number(one: RowConfig, id: string): NumberOf {
    let known = this._numbers.get(one);
    if (!known) {
      known = new NumberOf(this, () => ({ ...one, entity: id }));
      this._numbers.set(one, known);
    }
    return known;
  }

  /** The number of a sensor or a helper, e.g. "20.4°" or "45%". */
  private _figure(st: HassEntity): string | undefined {
    const n = Number(st.state);
    if (
      !["sensor", ...NUMBERS].includes(domainOf(st.entity_id)) ||
      !st.state.trim() ||
      !Number.isFinite(n)
    )
      return undefined;
    return withUnit(
      this.hass,
      n,
      st.attributes.unit_of_measurement,
      this.hass?.entities?.[st.entity_id]?.display_precision ??
        st.state.split(".")[1]?.length ??
        0,
    );
  }

  /** A row for something `filters` found. */
  private _filtered(st: HassEntity): RowOptions {
    const { hass } = this;
    const { secondary = "state" } = this.config;
    const id = st.entity_id;
    if (domainOf(id) === "person") return this._entity({}, id);
    const below = this._battery(st);
    if (below && secondary === "state")
      return {
        name: this._shownName(st),
        icon: iconOf(st),
        value: this._figure(st),
        below,
        onOpen: () => moreInfo(this, id),
      };
    const changed = Date.parse(st.last_changed);
    let second = fmtState(hass, st);
    if (secondary === "last_changed")
      second = Number.isNaN(changed) ? "" : agoText(changed, hass);
    else if (secondary.startsWith("attribute:"))
      second = String(st.attributes[secondary.slice(10)] ?? "");
    return {
      name: friendlyName(st),
      icon: iconOf(st),
      second,
      // Not for "unknown": that is also a scene nobody has used yet.
      offline:
        secondary === "state" && st.state === "unavailable"
          ? t(hass, "common.offline")
          : undefined,
      onOpen: () => moreInfo(this, id),
    };
  }

  // --- drawing ---------------------------------------------------------------------

  protected content(): TemplateResult {
    const { hass } = this;
    const { title, rows: asked = [], show, empty } = this.config;
    const banks = this._banks();
    // In the editor a list with only this shows a row too.
    const own = asked.filter((one) => one.kind !== "bank");
    const found = this._found();
    this._drawn = found.map((st) => st.entity_id);
    const all = [
      ...own.flatMap((one) => this._row(one)),
      ...found.map((st) => this._filtered(st)),
    ].map(({ onOpen, ...one }) => ({
      ...one,
      onOpen:
        onOpen &&
        (() => {
          if (!inEditor(this)) onOpen();
        }),
    }));
    const more = !!show && show < all.length;
    const shown = more && !this._all ? all.slice(0, show) : all;
    const wrong = own.length > 0 && own.every((one) => one.each);
    let list: unknown =
      this.preview && asked.length && !own.length && !banks.length
        ? rows([this._clear()])
        : nothing;
    if (shown.length && this.config.columns === 2)
      list = html`<ul class="grid grid-cols-2 gap-2 @max-[260px]:grid-cols-1">
        ${shown.map(
          ({ value, ...one }) =>
            html`<li>
              ${tile(
                line({
                  ...one,
                  second: [value, one.second].filter(Boolean).join(", "),
                  arrow: false,
                }),
              )}
            </li>`,
        )}
      </ul>`;
    else if (
      own.length === 3 &&
      own.every((one) => one.window) &&
      !found.length
    )
      list = tile(shown.map(row), { list: true, cls: BESIDE });
    else if (shown.length)
      list = wrong
        ? surface(
            html`<ul>
              ${shown.map(row)}
            </ul>`,
            { look: "attention" },
          )
        : rows(shown);
    else if (empty) list = status(hass, { kind: "good", title: empty });
    return html`<div class="grid grid-cols-1 gap-2">
      ${
        title && (list !== nothing || banks.length)
          ? html`<h2
              class="${type.heading} m-0 px-1 text-ink [overflow-wrap:anywhere]"
            >
              ${title}
            </h2>`
          : nothing
      }
      ${banks} ${list}
      ${
        more
          ? button(
              this._all
                ? t(hass, "buttons.less")
                : t(hass, "common.show_all", { n: all.length }),
              () => {
                this._all = !this._all;
              },
              { outline: true, expanded: this._all },
            )
          : nothing
      }
    </div>`;
  }

  getCardSize(): number {
    return Math.max(1, this.config.rows?.length ?? 2);
  }
}
