/* ================================================================== *
 * bank-sensors — finding fibbers-bridge's bank sensors. Their entity ids
 * come from names in the Home Assistant language ("…_last_sync",
 * "…_laatst_opgehaald"), so they are found in the entity registry by the
 * bridge's translation key instead, with the English id as a fallback for
 * a frontend without the registry.
 * ================================================================== */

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
