import { t } from "@shared/i18n";
import { friendlyName } from "@shared/util";
import type { HomeAssistant } from "@/types/home-assistant";

type Hass = HomeAssistant | undefined;

const PERIODS = [
  { until: 6, key: "night" },
  { until: 12, key: "morning" },
  { until: 18, key: "afternoon" },
  { until: 23, key: "evening" },
  { until: 24, key: "night" },
];

/** "Good evening", or "Good evening, Robin" with a person. */
export function greeting(
  hass: Hass,
  person?: string,
  now = new Date(),
): string {
  const { key } = PERIODS.find(({ until }) => now.getHours() < until)!;
  const words = t(hass, `greeting.${key}`);
  const name = person && hass?.states[person]?.attributes.friendly_name;
  return name ? `${words}, ${name}` : words;
}

/** "Robin, Sam and Kim are home". */
export function whoIsHome(hass: Hass, people: string[]): string {
  if (!hass) return "";
  const names = people
    .map((id) => hass.states[id])
    .filter((st) => st?.state === "home")
    .map((st) => friendlyName(st));
  if (!names.length) return t(hass, "greeting.nobody_home");
  const last = names.at(-1)!;
  const all =
    names.length > 1
      ? `${names.slice(0, -1).join(", ")} ${t(hass, "common.and")} ${last}`
      : last;
  return t(hass, "greeting.at_home", { names: all, count: names.length });
}
