/* Finding fibbers-bridge's bank sensors. Their entity ids come from names in the Home
 * Assistant language ("…_last_sync", "…_laatst_opgehaald"), so they are found in the
 * entity registry by the bridge's translation key instead. */
import { numOr, obj, str, type Obj } from "./attrs";

const PLATFORM = "fibbers_bridge";

/** The bridge's translation keys of the bank sensors the cards read. */
type BankSensorKey = "balance" | "last_sync" | "reads_today" | "valid_until";

interface RegistryEntry {
  platform?: string;
  translation_key?: string | null;
  device_id?: string | null;
}

/** The parts of hass this module reads. */
export interface Registries {
  states: Record<string, unknown>;
  entities?: Record<string, RegistryEntry | undefined>;
  devices?: Record<
    string,
    { name?: string | null; name_by_user?: string | null } | undefined
  >;
}

/** The bridge's sensors with translation key `key`, sorted by entity id. */
export function bankSensors(
  hass: Registries | undefined,
  key: BankSensorKey,
): string[] {
  const reg = hass?.entities;
  if (!reg) return [];
  return Object.keys(reg)
    .filter(
      (id) =>
        reg[id]?.platform === PLATFORM &&
        reg[id]?.translation_key === key &&
        id in hass.states,
    )
    .sort();
}

/** The name of the device (the bank) an entity belongs to, or "". */
export function deviceName(hass: Registries | undefined, id: string): string {
  const device = hass?.devices?.[hass.entities?.[id]?.device_id ?? ""];
  return device?.name_by_user || device?.name || "";
}

/** Whether two entities belong to the same bank connection (device). */
const sameDevice = (hass: Registries | undefined, a: string, b: string) => {
  const device = hass?.entities?.[a]?.device_id;
  return !!device && device === hass?.entities?.[b]?.device_id;
};

/** A bank account the cards show: its name and its balance sensor. */
export interface AccountRef {
  name: string;
  entity: string;
}

const isRef = (a: unknown): a is AccountRef =>
  !!a &&
  typeof a === "object" &&
  typeof (a as AccountRef).entity === "string" &&
  typeof (a as AccountRef).name === "string";

/**
 * The accounts a card shows: the configured ones, or else every balance
 * sensor of the bridge, named as Home Assistant names it without the bank
 * in front ("Joint balance").
 */
export function accountRefs(
  hass: Registries | undefined,
  configured: unknown,
): AccountRef[] {
  if (Array.isArray(configured) && configured.length)
    return configured.filter(isRef);
  return bankSensors(hass, "balance").map((entity) => {
    const st = hass?.states[entity] as
      { attributes?: { friendly_name?: string } } | undefined;
    const full = st?.attributes?.friendly_name || entity;
    const bank = deviceName(hass, entity);
    return {
      entity,
      name:
        bank && full.startsWith(`${bank} `)
          ? full.slice(bank.length + 1)
          : full,
    };
  });
}

/** Why `accounts` can't be a card's list of accounts, or null when it can. */
export const accountsProblem = (accounts: unknown): string | null =>
  accounts != null && !Array.isArray(accounts)
    ? "`accounts` must be a list of { name, entity }"
    : null;

/**
 * The names of the accounts read through the same bank connection as
 * `id`: two connections to one bank have the same name, and these tell
 * them apart.
 */
export const accountsOf = (
  hass: Registries | undefined,
  id: string,
  accounts: AccountRef[],
): string[] =>
  accounts.filter((a) => sameDevice(hass, a.entity, id)).map((a) => a.name);

// ---- the connections --------------------------------------------------------

/** A connection to a bank: one login, that reads one or more accounts. */
export interface Connection {
  bank: string;
  /** Whose it is, or the accounts it reads when it has no name. */
  who: string;
  /** When it was last read; "" when it never was. */
  readAt: string;
  /** Why the last try failed, or "". */
  error: string;
}

const attributes = (hass: Registries, id: string): Obj =>
  obj(obj(hass.states[id])?.attributes) ?? {};

/**
 * Every connection of the bridge, the last read first; `accounts` name one
 * without a person.
 */
export const connections = (
  hass: Registries,
  accounts: AccountRef[],
): Connection[] =>
  bankSensors(hass, "last_sync")
    .map((id) => {
      const a = attributes(hass, id);
      const readAt = str(obj(hass.states[id])?.state);
      return {
        bank: str(a.bank),
        who: str(a.person) || accountsOf(hass, id, accounts).join(", "),
        readAt: Number.isFinite(Date.parse(readAt)) ? readAt : "",
        error: str(a.last_error),
      };
    })
    .sort((a, b) => (Date.parse(b.readAt) || 0) - (Date.parse(a.readAt) || 0));

const WEEK_MS = 7 * 24 * 3600e3;

/** A connection someone has to approve at the bank again. */
export interface Approval {
  bank: string;
  who: string;
  /** Nothing comes in any more. */
  stopped: boolean;
  /** Stopped: the last read. Else when the access ends. "" when nobody knows. */
  at: string;
}

/** The connections the bridge asks an approval for. */
export function approvals(
  hass: Registries | undefined,
  now = Date.now(),
): Approval[] {
  if (!hass) return [];
  const ends = bankSensors(hass, "valid_until");
  return bankSensors(hass, "last_sync").flatMap((id) => {
    const a = attributes(hass, id);
    if (a.needs_approval !== true) return [];
    const time = (of?: string): string => {
      const at = str(obj(hass.states[of ?? ""])?.state);
      return Number.isFinite(Date.parse(at)) ? at : "";
    };
    const until = time(ends.find((end) => sameDevice(hass, end, id)));
    // The bridge asks a week before the end. Earlier than that the bank refused.
    const left = Date.parse(until) - now;
    const stopped = !until || left <= 0 || left > WEEK_MS;
    return [
      {
        bank: str(a.bank),
        who: str(a.person),
        stopped,
        at: stopped ? time(id) : until,
      },
    ];
  });
}

/** Today's reads of the most used connection; null without one. */
export function readsUsed(
  hass: Registries,
): { used: number; of: number } | null {
  const [most] = bankSensors(hass, "last_sync")
    .map((id) => {
      const a = attributes(hass, id);
      return { used: numOr(a.reads_used, -1), of: numOr(a.reads_per_day, 0) };
    })
    .filter((r) => r.used >= 0)
    .sort((a, b) => b.used - a.used);
  return most ?? null;
}
