/* What needs someone, found from the checks of a list. No Lit and no texts here, so the
 * card, its window and the tests share it. */
import type { HassEntity } from "@/types/home-assistant";

/** One thing a list looks at. */
export interface AlertCheck {
  type?: string;
  exclude?: string[];
  exclude_pattern?: string;
  below?: number;
  entity?: string;
  max_hours?: number;
}

export type AlertKind = "battery" | "lamp" | "updates" | "backup";

/** One thing that needs someone. */
export interface AlertItem {
  kind: AlertKind;
  /** The entity it's about; of updates the first one. */
  entity: string;
  /** Its name: the device of a battery, the lamp, the first update. */
  name: string;
  /** The percentage of a battery, how many updates, the hours since the backup. */
  n: number;
  /** The device of the entity, when Home Assistant knows it. */
  device?: string;
}

/** The part of Home Assistant the checks read. */
export interface AlertSource {
  states: Record<string, HassEntity>;
  entities?: Record<string, { device_id?: string | null }>;
  devices?: Record<
    string,
    { name?: string | null; name_by_user?: string | null }
  >;
}

const patterns = new WeakMap<AlertCheck, RegExp>();

/** The `exclude_pattern` of a check as a regex, made once. It throws when the pattern is wrong. */
export function excludePattern(check: AlertCheck): RegExp | undefined {
  if (!check?.exclude_pattern) return undefined;
  let re = patterns.get(check);
  if (!re) {
    try {
      re = new RegExp(check.exclude_pattern, "i");
    } catch (e) {
      throw new Error(
        `fibbers-list: invalid exclude_pattern "${check.exclude_pattern}" — ${(e as Error).message}`,
      );
    }
    patterns.set(check, re);
  }
  return re;
}

const nameOf = (s: HassEntity): string =>
  s.attributes.friendly_name || s.entity_id;

const gone = (s: HassEntity | undefined): boolean =>
  !s || s.state === "unavailable" || s.state === "unknown";

/** What a battery is in: the name of its device, or its own. */
export function batteryName(hass: AlertSource, s: HassEntity): string {
  const device = hass.entities?.[s.entity_id]?.device_id;
  const known = device ? hass.devices?.[device] : undefined;
  return known?.name_by_user || known?.name || nameOf(s);
}

function found(c: AlertCheck, hass: AlertSource, now: number): AlertItem[] {
  const states = Object.values(hass.states);
  const re = excludePattern(c);
  // The pattern is written from what's on screen, so it looks at the id and the name.
  const kept = (s: HassEntity): boolean =>
    !(c.exclude || []).includes(s.entity_id) &&
    !(re && (re.test(s.entity_id) || re.test(nameOf(s))));
  const deviceOf = (id: string): string | undefined =>
    hass.entities?.[id]?.device_id || undefined;
  switch (c.type) {
    case "unavailable_lights":
      return states
        .filter((s) => s.entity_id.startsWith("light.") && kept(s) && gone(s))
        .map((s) => ({
          kind: "lamp" as const,
          entity: s.entity_id,
          name: nameOf(s),
          n: 0,
          device: deviceOf(s.entity_id),
        }));
    case "low_battery": {
      const below = c.below ?? 20;
      return states
        .filter(
          (s) =>
            s.attributes?.device_class === "battery" &&
            parseFloat(s.state) < below &&
            kept(s),
        )
        .map((s) => ({
          kind: "battery" as const,
          entity: s.entity_id,
          name: batteryName(hass, s),
          n: parseFloat(s.state),
          device: deviceOf(s.entity_id),
        }));
    }
    case "updates": {
      const ups = states.filter(
        (s) => s.entity_id.startsWith("update.") && s.state === "on",
      );
      return ups.length
        ? [
            {
              kind: "updates",
              entity: ups[0].entity_id,
              name: (ups[0].attributes.title as string) || nameOf(ups[0]),
              n: ups.length,
            },
          ]
        : [];
    }
    case "backup_age": {
      const st = c.entity ? hass.states[c.entity] : undefined;
      if (!c.entity || gone(st)) return [];
      const hours = (now - Date.parse(st!.state)) / 3.6e6;
      return hours > (c.max_hours ?? 26)
        ? [
            {
              kind: "backup",
              entity: c.entity,
              name: nameOf(st!),
              n: Math.round(hours),
            },
          ]
        : [];
    }
    default:
      return [];
  }
}

/** Everything the checks find, in the order of the checks. A check that breaks finds nothing. */
export function findItems(
  hass: AlertSource,
  checks: AlertCheck[],
  now = Date.now(),
): AlertItem[] {
  return (checks || []).flatMap((c) => {
    try {
      return found(c, hass, now);
    } catch {
      return [];
    }
  });
}

const ORDER: AlertKind[] = ["battery", "lamp", "updates", "backup"];

/** The same things as the window lists them: batteries, lamps, updates, the backup. */
export const byKind = (items: AlertItem[]): AlertItem[] =>
  [...items].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));

/** The kinds that were found, each once, in the order they were found. */
export const kindsOf = (items: AlertItem[]): AlertKind[] => [
  ...new Set(items.map((i) => i.kind)),
];
