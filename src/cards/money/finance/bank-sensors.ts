/* ================================================================== *
 * bank-sensors — finding fibbers-bridge's bank sensors. Their entity ids
 * come from names in the Home Assistant language ("…_last_sync",
 * "…_laatst_opgehaald"), so they are found in the entity registry by the
 * bridge's translation key instead, with the English id as a fallback for
 * a frontend without the registry.
 * ================================================================== */
import { numOr, obj, str, type Obj } from "./attrs";

const PLATFORM = "fibbers_bridge";

/** The bridge's translation keys of the bank sensors the cards read. */
export type BankSensorKey = "balance" | "last_sync" | "reads_today";

const ENGLISH_ID: Record<BankSensorKey, RegExp> = {
  balance: /^sensor\..+_balance(_\d+)?$/,
  last_sync: /^sensor\..+_last_sync(_\d+)?$/,
  reads_today: /^sensor\..+_reads_today(_\d+)?$/,
};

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
  if (!hass) return [];
  const reg = hass.entities;
  const ids = reg
    ? Object.keys(reg).filter(
        (id) =>
          reg[id]?.platform === PLATFORM && reg[id]?.translation_key === key,
      )
    : Object.keys(hass.states).filter((id) => ENGLISH_ID[key].test(id));
  return ids.filter((id) => id in hass.states).sort();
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
  /** Whose it is, or the accounts it reads when the bridge doesn't say. */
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
        bank: str(a.bank) || deviceName(hass, id) || str(a.friendly_name) || id,
        who: str(a.person) || accountsOf(hass, id, accounts).join(", "),
        readAt: Number.isFinite(Date.parse(readAt)) ? readAt : "",
        error: str(a.last_error),
      };
    })
    .sort((a, b) => (Date.parse(b.readAt) || 0) - (Date.parse(a.readAt) || 0));

// What a bank allows, for a bridge that doesn't say.
const READS_PER_DAY = 4;

/** Today's reads of the most used connection; null when nothing counts them. */
export function readsUsed(
  hass: Registries,
): { used: number; of: number } | null {
  const reported = bankSensors(hass, "last_sync").map((id) => {
    const a = attributes(hass, id);
    return { used: numOr(a.reads_used, -1), of: numOr(a.reads_per_day, 0) };
  });
  const counted = bankSensors(hass, "reads_today").map((id) => ({
    used: numOr(obj(hass.states[id])?.state, -1),
    of: 0,
  }));
  const [most] = [...reported, ...counted]
    .filter((r) => r.used >= 0)
    .sort((a, b) => b.used - a.used);
  return most ? { used: most.used, of: most.of || READS_PER_DAY } : null;
}
