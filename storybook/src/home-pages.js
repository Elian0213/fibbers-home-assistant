/* The eight home pages as docs/setup.md configures them, in a stand-in for Home Assistant's
 * sections view, with the invented household of storybook/src/home/. */
import css from "./finance-page.css?inline";
import { makeHass } from "./hass.js";
import { renderCard } from "./story.js";
import { ALARM } from "./home/music.js";
import { REMOTE, TV_ON } from "./home/tv.js";

const groups = import.meta.glob("./home/*.js", { eager: true });

/** A Home Assistant with only this household in it. */
export function homeHass(patch = {}) {
  const hass = makeHass();
  // The same object the fake service calls change.
  Object.keys(hass.states).forEach((id) => delete hass.states[id]);
  const answers = {};
  const more = {};
  Object.values(groups).forEach((group) => {
    Object.assign(answers, group.answers);
    const { entities, devices, areas } = group;
    Object.entries({ entities, devices, areas, ...group.hass }).forEach(
      ([key, value]) => {
        more[key] = { ...more[key], ...value };
      },
    );
    if (group.formatEntityState)
      more.formatEntityState = group.formatEntityState;
    Object.entries({ ...group.states }).forEach(([id, st]) => {
      hass.states[id] = {
        entity_id: id,
        attributes: {},
        last_changed: "",
        last_updated: "",
        ...st,
      };
    });
  });
  Object.entries(patch).forEach(([id, st]) => {
    if (st === null) delete hass.states[id];
    else hass.states[id] = { ...hass.states[id], entity_id: id, ...st };
  });
  const answer = (msg) => answers[msg.type]?.(msg, hass);
  return {
    ...hass,
    ...more,
    callWS: async (msg) => answer(msg) ?? {},
    connection: {
      subscribeMessage: (cb, msg) => {
        const first = answer(msg);
        if (first !== undefined) cb(first);
        return Promise.resolve(() => {});
      },
      sendMessagePromise: async (msg) => answer(msg) ?? {},
    },
  };
}

const card = (type, config = {}) => ({
  type: `custom:fibbers-${type}`,
  ...config,
});
const heading = (title) => card("title", { variant: "part", title });
const list = (...rows) => card("list", { rows });
const at = (page) => `/home/${page}`;
const call = (action, entity, data) => ({
  action: "perform-action",
  perform_action: action,
  target: { entity_id: entity },
  ...(data ? { data } : {}),
});
const press = (name, icon, action, more = {}) => ({
  name,
  ...(icon ? { icon: `solar:${icon}-bold-duotone` } : {}),
  tap_action: action,
  ...more,
});
const goTo = (page) => ({ action: "navigate", navigation_path: at(page) });
/** The title of a page under More. */
const backTitle = (title) => card("title", { title, back: at("more") });
const ALARM_ICON = "solar:alarm-bold-duotone";
/** What the row "needs you" looks at. */
const CHECKS = [
  { type: "unavailable_lights" },
  { type: "low_battery", below: 20 },
  { type: "updates" },
];
const ALL = "light.all_lights";
const light = (name, entity, icon, more = {}) =>
  card("light", { entity, name, icon: `solar:${icon}-bold-duotone`, ...more });
const room = (name, entity, icon) =>
  light(name, entity, icon, { size: "small" });

/** The menu every page has. */
const NAV = card("nav", {
  tabs: [
    ["Home", "home-2"],
    ["Lights", "lightbulb-bolt"],
    ["Music", "music-notes"],
    ["TV", "tv"],
    ["More", "widget"],
  ].map(([name, icon]) => ({
    name,
    icon: `solar:${icon}-bold-duotone`,
    path: at(name.toLowerCase()),
    ...(name === "More"
      ? { pages: ["alarm", "kitchen", "system"].map(at) }
      : {}),
  })),
});

// Inside, outside and our house: two halves and a whole on a phone, three beside each other on a
// desktop. A card can't know which, so the page has a section for each.
// Three columns fit next to Home Assistant's open menu from this width on.
const WIDE = "(min-width: 1350px)";

const TILES = (half, whole) => [
  card("sensor", {
    graph: true,
    entity: "sensor.kitchen_temperature",
    name: "Inside",
    grid_options: { columns: half },
  }),
  card("sensor", {
    entity: "weather.home",
    name: "Outside",
    grid_options: { columns: half },
  }),
  card("goal", {
    variant: "home",
    name: "Our house",
    entity: "sensor.household_savings",
    budget: "sensor.household_day_budget",
    today_path: "/finance/today",
    plan_path: "/finance/plan",
    grid_options: { columns: whole },
  }),
];

/** Per page its columns and its sections: `[column span, cards]`. */
const PAGES = {
  home: [
    3,
    [
      [
        3,
        [
          card("title", {
            variant: "home",
            people: ["person.robin", "person.sam"],
          }),
          list({ kind: "bank" }, { kind: "needs_you", checks: CHECKS }),
        ],
      ],
      [3, TILES(6, 12), "phone"],
      [3, TILES(12, 12), "desktop"],
      [
        2,
        [
          heading("Rooms"),
          room("Living room", "light.living_room", "sofa-2"),
          room("Kitchen", "light.kitchen", "chef-hat"),
          room("Hall", "light.hall", "exit"),
          room("Bedroom", "light.bedroom", "bed"),
          card("buttons", {
            buttons: [
              press("All off", "power", call("light.turn_off", ALL)),
              press(
                "Warm",
                "sun-fog",
                call("light.turn_on", ALL, {
                  brightness_pct: 55,
                  color_temp_kelvin: 2300,
                }),
              ),
              press(
                "Bright",
                "sun",
                call("light.turn_on", ALL, { brightness_pct: 100 }),
              ),
              press(
                "Kitchen sensor",
                "running-2",
                call(
                  "input_boolean.toggle",
                  "input_boolean.kitchen_motion_light",
                ),
                {
                  active_when: {
                    entity: "input_boolean.kitchen_motion_light",
                    state: "on",
                  },
                },
              ),
            ],
          }),
        ],
      ],
      [
        1,
        [
          heading("Playing and alarm"),
          card("player", {
            entity: "media_player.living_room",
            name: "Living room",
            compact: true,
          }),
          ALARM,
        ],
      ],
    ],
  ],
  lights: [
    2,
    [
      [2, [card("title", { title: "Lights", entity: ALL })]],
      [
        1,
        [
          light("All lights", ALL, "lightbulb-bolt"),
          list(
            ...[
              ["Living room", "light.living_room", "sofa-2"],
              ["Kitchen", "light.kitchen", "chef-hat"],
              ["Hall", "light.hall", "exit"],
              ["Bedroom", "light.bedroom", "bed"],
            ].map(([name, entity, icon]) => ({
              entity,
              name,
              icon: `solar:${icon}-bold-duotone`,
            })),
          ),
        ],
      ],
      [
        1,
        [
          heading("Moods"),
          card("buttons", {
            show: 6,
            buttons: [
              ["Bright", "sun"],
              ["Romantic", "heart"],
              ["Cozy fire", "fire"],
              ["Films", "clapperboard-play"],
              ["Ocean", "waterdrops"],
              ["Sunset", "sunset"],
              ["Relax", "moon-stars"],
              ["Read", "notebook"],
              ["Focus", "lightbulb"],
              ["Night light", "moon"],
              ["Party", "confetti"],
            ].map(([name, icon]) => ({
              name,
              icon: `solar:${icon}-bold-duotone`,
              entity: `scene.${name.toLowerCase().replace(" ", "_")}`,
            })),
          }),
        ],
      ],
    ],
  ],
  music: [
    2,
    [
      [2, [card("title", { title: "Music" })]],
      [
        1,
        [
          card("player", {
            entity: "media_player.living_room",
            name: "Living room",
            stations: "input_select.radio_station",
          }),
        ],
      ],
      [
        1,
        [
          heading("Stations"),
          card("buttons", {
            entity: "input_select.radio_station",
            player: "media_player.living_room",
            show: 5,
          }),
          heading("Television"),
          card("player", {
            players: ["media_player.apple_tv", "media_player.television"],
          }),
        ],
      ],
    ],
  ],
  tv: [
    1,
    [
      [
        1,
        [
          {
            ...REMOTE,
            shortcuts: [
              press(
                "Film light",
                "clapperboard-play",
                call("scene.turn_on", "scene.films"),
              ),
              press(
                "All TVs off",
                "power",
                call("media_player.turn_off", [
                  "media_player.television",
                  "media_player.apple_tv",
                ]),
              ),
              press("Lights off", "lightbulb", call("light.turn_off", ALL)),
            ],
          },
        ],
      ],
    ],
  ],
  more: [
    2,
    [
      [2, [card("title", { title: "More" })]],
      [
        2,
        [
          card("list", {
            columns: 2,
            rows: [{ entity: "person.robin" }, { entity: "person.sam" }],
          }),
        ],
      ],
      [
        1,
        [
          heading("Settings"),
          list(
            {
              kind: "alarm",
              enable: "input_boolean.alarm",
              time: "input_datetime.alarm_time",
              days: "input_select.alarm_days",
              tap_action: goTo("alarm"),
            },
            {
              entity: "input_boolean.kitchen_motion_light",
              name: "Kitchen light",
              icon: "solar:chef-hat-bold-duotone",
              secondary: "Turns on when you walk in",
              tap_action: goTo("kitchen"),
            },
            { domain: "automation", name: "Automations" },
          ),
        ],
      ],
      [
        1,
        [
          heading("House"),
          list(
            {
              entity: "binary_sensor.kitchen_motion",
              name: "Motion",
              related: ["input_boolean.kitchen_motion_light"],
            },
            {
              kind: "backup",
              entity: "sensor.backup_last_successful_automatic_backup",
            },
            {
              name: "System",
              icon: "solar:cpu-bold-duotone",
              secondary: "Memory, storage and network",
              tap_action: goTo("system"),
            },
          ),
        ],
      ],
    ],
  ],
  alarm: [
    2,
    [
      [2, [backTitle("Alarm")]],
      [
        1,
        [
          list(
            { entity: "input_boolean.alarm", name: "Alarm", icon: ALARM_ICON },
            { entity: "input_datetime.alarm_time", name: "Time" },
          ),
          card("buttons", { entity: "input_select.alarm_days" }),
          heading("Light"),
          list(
            {
              entity: "input_number.sunrise_minutes",
              name: "Sunrise takes",
              icon: "solar:sunrise-bold-duotone",
              control: "stepper",
            },
            {
              entity: "input_number.reading_lamp_earlier",
              name: "Reading lamp",
              icon: "solar:lamp-bold-duotone",
              secondary: "Starts earlier",
              control: "stepper",
            },
          ),
          card("value", {
            entity: "input_number.sunrise_brightness",
            name: "Brightness at the end",
          }),
        ],
      ],
      [
        1,
        [
          heading("Radio"),
          list(
            {
              entity: "input_boolean.alarm_radio",
              name: "Radio",
              icon: "solar:soundwave-bold-duotone",
            },
            {
              entity: "input_select.alarm_station",
              name: "Station",
              icon: "solar:music-notes-bold-duotone",
              player: "media_player.living_room",
            },
          ),
          card("value", {
            entity: "input_number.alarm_volume",
            name: "Volume",
          }),
          heading("Lamps that join in"),
          list(
            ...[
              ["input_boolean.wake_bedroom", "Bedroom strip", "bed"],
              ["input_boolean.wake_hall", "Hall lamp", "exit"],
              ["input_boolean.wake_reading", "Reading lamp", "lamp"],
              ["input_boolean.wake_kitchen", "Kitchen strip", "chef-hat"],
            ].map(([entity, name, icon]) => ({
              entity,
              name,
              icon: `solar:${icon}-bold-duotone`,
            })),
          ),
          heading("Try it"),
          card("buttons", {
            buttons: [
              ["Light", "light_in_the_morning"],
              ["Radio", "radio_in_the_morning"],
            ].map(([name, id]) =>
              press(name, null, call("automation.trigger", `automation.${id}`)),
            ),
          }),
        ],
      ],
    ],
  ],
  kitchen: [
    2,
    [
      [2, [backTitle("Kitchen")]],
      [
        1,
        [
          light("Kitchen strip", "light.kitchen", "chef-hat"),
          list({
            entity: "input_boolean.kitchen_motion_light",
            name: "Light when we walk in",
            icon: "solar:running-2-bold-duotone",
          }),
          heading("What it turns on"),
          card("buttons", { entity: "input_select.kitchen_part" }),
          ...["day", "night"].flatMap((part) =>
            [
              list({
                entity: `input_datetime.kitchen_${part}_from`,
                name: "Starts at",
              }),
              card("value", {
                entity: `input_number.kitchen_${part}_brightness`,
                name: "Brightness",
              }),
              card("buttons", { entity: `input_select.kitchen_${part}_color` }),
            ].map((c) => ({
              ...c,
              // As two tabs: the buttons above say which of the two is in view.
              visibility: [
                {
                  condition: "state",
                  entity: "input_select.kitchen_part",
                  state: part === "day" ? "By day" : "At night",
                },
              ],
            })),
          ),
        ],
      ],
      [
        1,
        [
          heading("When"),
          list(
            {
              entity: "input_number.kitchen_stays_on",
              name: "Stays on",
              secondary: "After motion",
              icon: "solar:hourglass-bold-duotone",
              control: "stepper",
            },
            {
              entity: "input_number.kitchen_darker_than",
              name: "Darker than",
              icon: "solar:sun-bold-duotone",
              control: "stepper",
            },
          ),
          card("sensor", {
            entity: "sensor.kitchen_illuminance",
            name: "Light in the kitchen",
            graph: true,
            limit: "input_number.kitchen_darker_than",
            limit_name: "Below this line the light may turn on",
            grid_options: { columns: 12 },
          }),
          heading("The sensor"),
          card("sensor", {
            metrics: [
              {
                entity: "sensor.kitchen_temperature",
                name: "Temperature",
                icon: "solar:temperature-bold-duotone",
              },
              {
                entity: "sensor.kitchen_battery",
                name: "Battery",
                icon: "solar:battery-low-bold-duotone",
              },
            ],
          }),
          card("buttons", {
            buttons: [
              press(
                "Test the light",
                null,
                call("automation.trigger", "automation.light_when_i_walk_in"),
              ),
            ],
          }),
        ],
      ],
    ],
  ],
  system: [
    2,
    [
      [2, [backTitle("System")]],
      [
        1,
        [
          {
            ...list({ kind: "needs_you", each: true, checks: CHECKS }),
            title: "Needs you",
          },
          heading("Server"),
          card("sensor", {
            bars: true,
            metrics: [
              { entity: "sensor.server_processor", name: "Processor" },
              { entity: "sensor.server_memory", name: "Memory" },
              {
                entity: "sensor.server_temperature",
                name: "Temperature",
                secondary: "Fine below 80°",
                max: 100,
              },
              { entity: "sensor.server_disk", name: "Disk" },
            ],
          }),
        ],
      ],
      [
        1,
        [
          heading("Backup"),
          list({
            kind: "backup",
            entity: "sensor.backup_last_successful_automatic_backup",
          }),
          heading("Batteries"),
          card("list", {
            filters: [{ attributes: { device_class: "battery" } }],
          }),
          heading("Network"),
          card("sensor", {
            metrics: [
              {
                entity: "sensor.network_down",
                name: "Download",
                icon: "solar:download-minimalistic-bold-duotone",
              },
              {
                entity: "sensor.network_up",
                name: "Upload",
                icon: "solar:upload-minimalistic-bold-duotone",
              },
            ],
          }),
        ],
      ],
    ],
  ],
};

const element = (tag, cls, children) => {
  const el = document.createElement(tag);
  el.className = cls;
  el.append(...children);
  return el;
};

/** A page as a view of Home Assistant, as docs/setup.md has it. */
export function viewOf(name) {
  const [columns, sections] = PAGES[name];
  const title = name === "tv" ? "TV" : name[0].toUpperCase() + name.slice(1);
  const media = {
    phone: "(max-width: 1349px)",
    desktop: WIDE,
  };
  return {
    title,
    path: name,
    type: "sections",
    max_columns: columns,
    sections: sections.map(([span, cards, only], i) => ({
      type: "grid",
      ...(span > 1 ? { column_span: span } : {}),
      ...(only
        ? {
            visibility: [{ condition: "screen", media_query: media[only] }],
          }
        : {}),
      cards: [
        ...cards,
        ...(i ? [] : [{ ...NAV, hide_ha_tabs: true, more_info: true }]),
      ],
    })),
  };
}

/** One page, ready to show. */
export function renderPage(
  name,
  { hass = homeHass(name === "tv" ? TV_ON : {}) } = {},
) {
  const [columns, sections] = PAGES[name];
  // Home Assistant's own conditions, as far as these pages use them.
  const seen = ({ visibility = [] }) =>
    visibility.every((c) => hass.states[c.entity]?.state === c.state);
  const shown = sections.map(([span, cards, only]) => {
    const part = element(
      "div",
      "section",
      cards.filter(seen).map((c) => {
        const { grid_options: asked, visibility: _, ...config } = c;
        const el = renderCard(config, hass);
        el.wants = asked?.columns ?? el.getGridOptions?.().columns ?? 12;
        return el;
      }),
    );
    return Object.assign(part, { span, only });
  });
  shown[0].append(
    renderCard({ ...NAV, hide_ha_tabs: true, more_info: true }, hass),
  );
  // Home Assistant's shell: the cards sit in the shadow root of hui-root.
  const root = document.createElement("hui-root");
  const style = document.createElement("style");
  style.textContent = `${css}
    hui-sections-view { max-width: calc(var(--view) + 64px); margin: 0 auto; }
    .sections { grid-template-columns: repeat(var(--columns), minmax(0, 1fr)); }
    .section[hidden] { display: none; }
    .section > * { grid-column: span var(--takes); }`;
  // As Home Assistant does: a column needs 320 px and is at most 500 px wide, a section has 12
  // grid columns per column of the page it spans, and a card takes its own number of them.
  const lay = () => {
    const fit = (innerWidth >= 1094 && 3) || (innerWidth >= 740 && 2) || 1;
    const cols = Math.min(columns, fit);
    root.style.setProperty("--columns", cols);
    root.style.setProperty("--view", `${cols * 500 + (cols - 1) * 32}px`);
    shown.forEach((part) => {
      const all = 12 * Math.min(part.span, cols);
      part.hidden = part.only
        ? matchMedia(WIDE).matches !== (part.only === "desktop")
        : false;
      part.style.gridColumn = `span ${all / 12}`;
      part.style.gridTemplateColumns = `repeat(${all}, minmax(0, 1fr))`;
      part.style.columnGap = cols > 1 ? "16px" : "8px";
      [...part.children].forEach((el) => {
        el.style.setProperty(
          "--takes",
          el.wants === "full" ? all : Math.min(Number(el.wants), all),
        );
      });
    });
  };
  lay();
  addEventListener("resize", lay);
  const view = element("div", "", [
    element("hui-sections-view", "", [element("div", "sections", shown)]),
  ]);
  view.id = "view";
  root.attachShadow({ mode: "open" }).append(style, view);
  return root;
}
