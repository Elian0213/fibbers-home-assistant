import { expect } from "storybook/test";

import { parse } from "yaml";
import { migrateCard, migrateText } from "../../../scripts/migrate-4.mjs";
import SETUP from "../../../scripts/fixtures/setup-3.yaml?raw";
import README from "../../../README.md?raw";
import FINANCE from "../../../docs/finance.md?raw";
import NAVIGATION from "../../../docs/navigation.md?raw";
import REMOTE from "../../../docs/remote.md?raw";
import GUIDE from "../../../docs/setup.md?raw";
import USAGE from "../Usage.mdx?raw";
import { homeHass, viewOf } from "../../src/home-pages.js";
import { inEnglish } from "../../src/story.js";

export default {
  title: "Pages/Moved",
  parameters: {
    docs: {
      description: {
        component:
          "What `scripts/migrate-4.mjs` makes of an older dashboard: every card it writes is accepted by the card itself.",
      },
    },
  },
};

/** Every Fibbers card in this configuration, at any depth. */
const cardsIn = (value) => {
  if (!value || typeof value !== "object") return [];
  const own = String(value.type ?? "").startsWith("custom:fibbers-");
  return [...(own ? [value] : []), ...Object.values(value).flatMap(cardsIn)];
};

/** Why a card refuses its configuration; empty when it takes it. */
const refusal = (config) => {
  const tag = config.type.replace("custom:", "");
  if (!customElements.get(tag)) return `${tag} doesn't exist`;
  try {
    document.createElement(tag).setConfig(config);
    return "";
  } catch (e) {
    return `${tag}: ${e.message}`;
  }
};

const accepts = (cards) => ({
  render: () => {
    const list = document.createElement("div");
    const hass = homeHass();
    cards()
      .filter((config) => config.type !== "custom:fibbers-nav")
      .filter((config) => !refusal(config))
      .forEach((config) => {
        const card = document.createElement(config.type.replace("custom:", ""));
        card.setConfig(config);
        card.hass = hass;
        list.append(card);
      });
    return list;
  },
  ...inEnglish(async () => {
    await expect(cards().length).toBeGreaterThan(20);
    await expect(cards().map(refusal).filter(Boolean)).toEqual([]);
  }),
});

/** The views of the setup guide of version 3. */
export const Setup = accepts(() => cardsIn(parse(migrateText(SETUP).text)));

const light = "light.living_room";
const OLD = {
  section: { label: "Rooms" },
  greeting: {},
  "finance-title": { page: "plan" },
  back: {},
  chips: { chips: [{ name: "A", action: { action: "none" } }] },
  scene: { scenes: [{ scene: "scene.films", name: "Films" }] },
  master: { confirm: "hold", targets: { lights: [light] } },
  select: { entity: "input_select.radio_station" },
  rows: { rows: [{ entity: "person.sam" }] },
  entities: { filters: [{ domain: "light" }] },
  toggle: { entity: "input_boolean.alarm" },
  datetime: { entity: "input_datetime.alarm_time" },
  presence: {},
  "plan-links": {},
  backup: { entity: "sensor.backup_last_successful_automatic_backup" },
  alert: { checks: [{ type: "updates" }] },
  collapse: { title: "More", cards: [{ type: "custom:fibbers-greeting" }] },
  alarm: { time: "input_datetime.alarm_time" },
  scheduler: { time: "input_datetime.alarm_time" },
  number: { entity: "input_number.alarm_volume" },
  climate: { entity: "climate.living_room" },
  room: { name: "Living room", entities: [light] },
  "light-group": { entity: light },
  "light-row": { entity: light, compact: true },
  "light-detail": { entity: light, siblings: ["light.kitchen"] },
  stat: { entity: "sensor.kitchen_temperature" },
  graph: { entity: "sensor.kitchen_temperature" },
  weather: { entity: "weather.home" },
  sysmon: {
    metrics: [{ entity: "sensor.kitchen_temperature", label: "Inside" }],
  },
  media: { entity: "media_player.living_room" },
  remote: { entity: "remote.television", swipe: true },
  goal: { variant: "full" },
  accounts: { variant: "compact" },
};

/** One of each old card, with the least it needs. */
export const EveryCard = accepts(() =>
  Object.entries(OLD).flatMap(
    ([name, options]) =>
      migrateCard({ type: `custom:fibbers-${name}`, ...options }).cards,
  ),
);

const NAMES = ["home", "lights", "music", "tv", "more", "alarm", "kitchen"];
const PAGES = [...NAMES, "system"];

/** The views in the guide, with the addresses of these pages. */
const guide = () =>
  [...GUIDE.matchAll(/```yaml\n(- title:[\s\S]*?)```/g)].flatMap(([, yaml]) =>
    parse(
      yaml
        .replaceAll("/your-dashboard/", "/home/")
        .replaceAll("/dashboard-finance/", "/finance/"),
    ),
  );

/** The guide has the same views as the page stories. */
export const Guide = {
  ...accepts(() => cardsIn(guide())),
  ...inEnglish(async () => {
    await expect(guide()).toEqual(PAGES.map(viewOf));
  }),
};

/** The examples in the other texts. */
export const Docs = accepts(() =>
  [README, FINANCE, NAVIGATION, REMOTE, USAGE].flatMap((text) =>
    [...text.matchAll(/```yaml\n([\s\S]*?)```/g)].flatMap(([, yaml]) =>
      cardsIn(parse(yaml.replaceAll("[...]", "[{ path: /home }]"))),
    ),
  ),
);
