/* The options of fibbers-list, and its form. */
import type { ActionConfig } from "@shared/actions";
import type { LovelaceCardConfig } from "@/types/home-assistant";
import type { AlertCheck } from "./alert-items";
import type { EntityFilter } from "./entities-filter";

/** The finance windows a row can open. */
export type FinanceWindow = "savings" | "bills" | "coming_in";

export interface RowConfig {
  entity?: string;
  name?: string;
  icon?: string;
  /** The second line, instead of the one from the entity. */
  secondary?: string;
  secondary_entity?: string;
  tap_action?: ActionConfig;
  /** What belongs to the entity, for its window. */
  related?: string[];
  /** Ask before it switches. */
  confirm?: boolean;
  /** A number gets plus and minus. */
  control?: "stepper";
  step?: number;
  unit?: string;
  /** Of a select: the speaker that plays the option. */
  player?: string;
  /** All of them in one row, with how many there are. */
  domain?: "automation";
  window?: FinanceWindow;
  kind?: "alarm" | "needs_you" | "backup";
  /** needs_you: what it looks at, and a row for each thing instead of one for all. */
  checks?: AlertCheck[];
  each?: boolean;
  /** backup */
  result?: string;
  next?: string;
  stale_hours?: number;
  /** alarm: the options of its window. */
  time?: string;
  [option: string]: unknown;
}

export interface ListConfig extends LovelaceCardConfig {
  title?: string;
  rows?: RowConfig[];
  filters?: EntityFilter[];
  exclude?: EntityFilter[];
  sort?: "name" | "last_changed";
  /** Of the rows found by `filters`: state, last_changed or attribute:x. */
  secondary?: string;
  /** Never more than this. */
  max?: number;
  /** The first ones, and a button for the rest. */
  show?: number;
  /** Tiles beside each other instead of rows: who is home. */
  columns?: 2;
  /** What it says when `filters` find nothing. */
  empty?: string;
}

const select = (...options: string[]) => ({
  select: { mode: "dropdown", options },
});

const FILTER = {
  domain: { label: "Domain", selector: { text: {} } },
  entity_id: { label: "Entity id (regex)", selector: { text: {} } },
  state: { label: "State", selector: { text: {} } },
  state_not: { label: "State is not", selector: { text: {} } },
  below: { label: "Below", selector: { number: { mode: "box" } } },
  above: { label: "Above", selector: { number: { mode: "box" } } },
  stale_hours: { label: "Unchanged for (h)", selector: { number: { min: 1 } } },
  attributes: { label: "Attributes", selector: { object: {} } },
};

const filters = { object: { multiple: true, fields: FILTER } };

export const LIST_SCHEMA = [
  { name: "title", selector: { text: {} } },
  {
    name: "rows",
    selector: {
      object: {
        multiple: true,
        label_field: "name",
        description_field: "entity",
        fields: {
          entity: { label: "Entity", selector: { entity: {} } },
          name: { label: "Name", selector: { text: {} } },
          icon: { label: "Icon", selector: { icon: {} } },
          secondary: { label: "Second line", selector: { text: {} } },
          secondary_entity: {
            label: "Second line from",
            selector: { entity: {} },
          },
          tap_action: { label: "Tap action", selector: { ui_action: {} } },
          related: {
            label: "Related",
            selector: { entity: { multiple: true } },
          },
          confirm: { label: "Ask first", selector: { boolean: {} } },
          control: { label: "Control", selector: select("stepper") },
          player: {
            label: "Player",
            selector: { entity: { domain: "media_player" } },
          },
          domain: { label: "Domain", selector: select("automation") },
          window: {
            label: "Finance window",
            selector: select("savings", "bills", "coming_in"),
          },
          kind: {
            label: "Kind",
            selector: select("alarm", "needs_you", "backup"),
          },
          checks: { label: "Checks", selector: { object: {} } },
          each: { label: "A row for each", selector: { boolean: {} } },
          time: {
            label: "Alarm time",
            selector: { entity: { domain: "input_datetime" } },
          },
        },
      },
    },
  },
  { name: "filters", selector: filters },
  { name: "exclude", selector: filters },
  { name: "sort", selector: select("name", "last_changed") },
  { name: "secondary", selector: { text: {} } },
  { name: "max", selector: { number: { min: 1, mode: "box" } } },
  { name: "show", selector: { number: { min: 1, mode: "box" } } },
  { name: "columns", selector: { number: { min: 1, max: 2, mode: "box" } } },
  { name: "empty", selector: { text: {} } },
];

const KINDS = ["alarm", "needs_you", "backup"];
const WINDOWS = ["savings", "bills", "coming_in"];

/** Why a row can't work, or nothing. */
export function rowProblem(row: RowConfig): string | undefined {
  const { kind, window, entity, time, checks, domain } = row ?? {};
  if (kind && !KINDS.includes(kind)) return `kind must be ${KINDS.join(", ")}`;
  if (window && !WINDOWS.includes(window))
    return `window must be ${WINDOWS.join(", ")}`;
  if (domain && domain !== "automation") return "domain must be automation";
  if (kind === "alarm" && !time) return "an alarm needs time";
  if (kind === "needs_you" && !Array.isArray(checks))
    return "needs_you needs checks, a list";
  if (kind === "backup" && !entity) return "a backup needs entity";
  return undefined;
}
