/* The five home pages as docs/setup.md configures them, in a stand-in for Home Assistant's
 * sections view, with the invented household of storybook/src/home/. */
import css from "./finance-page.css?inline";
import { makeHass } from "./hass.js";
import { renderCard } from "./story.js";
import { ALARM } from "./home/music.js";
import { REMOTE, TV_ON } from "./home/tv.js";

// As a HACS install has them next to the cards.
window.FIBBERS_ICONS_URL = "./icons.full.json";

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
const section = (label) => card("section", { label });
const at = (page) => `/home/${page}`;
const call = (action, entity, data) => ({
  action: "perform-action",
  perform_action: action,
  target: { entity_id: entity },
  ...(data ? { data } : {}),
});
const chip = (name, icon, action, more = {}) => ({
  name,
  ...(icon ? { icon: `solar:${icon}-bold-duotone` } : {}),
  action,
  ...more,
});
const ALL = "light.all_lights";
const group = (name, entity, icon) =>
  card("light-group", { entity, name, icon: `solar:${icon}-bold-duotone` });
const room = (name, entity, icon) =>
  card("room", {
    name,
    icon: `solar:${icon}-bold-duotone`,
    entities: [entity],
  });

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
  })),
});

// Inside, outside and our house: two halves and a whole on a phone, three beside each other on a
// desktop. A card can't know which, so the page has a section for each.
// Three columns fit next to Home Assistant's open menu from this width on.
const WIDE = "(min-width: 1350px)";

const TILES = (half, whole) => [
  card("graph", {
    variant: "tile",
    entity: "sensor.kitchen_temperature",
    name: "Inside",
    grid_options: { columns: half },
  }),
  card("weather", {
    variant: "tile",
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
          card("greeting", { people: ["person.robin", "person.sam"] }),
          card("alert", {
            variant: "compact",
            checks: [
              { type: "unavailable_lights" },
              { type: "low_battery", below: 20 },
              { type: "updates" },
            ],
          }),
        ],
      ],
      [3, TILES(6, 12), "phone"],
      [3, TILES(12, 12), "desktop"],
      [
        2,
        [
          section("Rooms"),
          room("Living room", "light.living_room", "sofa-2"),
          room("Kitchen", "light.kitchen", "chef-hat"),
          room("Hall", "light.hall", "exit"),
          room("Bedroom", "light.bedroom", "bed"),
          card("chips", {
            chips: [
              chip("All off", "power", call("light.turn_off", ALL)),
              chip(
                "Warm",
                "sun-fog",
                call("light.turn_on", ALL, {
                  brightness_pct: 55,
                  color_temp_kelvin: 2300,
                }),
              ),
              chip(
                "Bright",
                "sun",
                call("light.turn_on", ALL, { brightness_pct: 100 }),
              ),
              chip(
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
          section("Playing and alarm"),
          card("media", {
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
      [
        2,
        [
          card("section", { variant: "page", label: "Lights", entity: ALL }),
          group("All lights", ALL, "lightbulb-bolt"),
          card("chips", {
            chips: [
              chip("Off", "power", call("light.turn_off", ALL)),
              ...[30, 70, 100].map((pct) =>
                chip(
                  `${pct}%`,
                  null,
                  call("light.turn_on", ALL, { brightness_pct: pct }),
                ),
              ),
              chip(
                "Warm",
                "sun-fog",
                call("light.turn_on", ALL, { color_temp_kelvin: 2300 }),
              ),
            ],
          }),
        ],
      ],
      [
        2,
        [
          section("Rooms"),
          ...[
            ["Living room", "light.living_room", "sofa-2"],
            ["Kitchen", "light.kitchen", "chef-hat"],
            ["Hall", "light.hall", "exit"],
            ["Bedroom", "light.bedroom", "bed"],
          ].map((lights) => ({
            ...group(...lights),
            grid_options: { columns: 12 },
          })),
        ],
      ],
      [
        2,
        [
          section("Moods"),
          card("scene", {
            favourites: 6,
            scenes: [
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
              scene: `scene.${name.toLowerCase().replace(" ", "_")}`,
            })),
          }),
        ],
      ],
    ],
  ],
  music: [
    2,
    [
      [2, [card("section", { variant: "page", label: "Music" })]],
      [
        1,
        [
          section("Speaker"),
          card("media", {
            entity: "media_player.living_room",
            name: "Living room",
          }),
        ],
      ],
      [
        1,
        [
          section("Radio"),
          card("select", {
            entity: "input_select.radio_station",
            player: "media_player.living_room",
            mode: "chips",
            chips_max: 5,
            header: false,
            icon: "solar:soundwave-bold-duotone",
          }),
          section("Television"),
          card("media", {
            entity: "media_player.apple_tv",
            name: "Apple TV",
            compact: true,
          }),
          card("media", {
            entity: "media_player.television",
            name: "Television",
            compact: true,
          }),
        ],
      ],
    ],
  ],
  tv: [
    2,
    [
      [2, [card("section", { variant: "page", label: "TV" })]],
      [1, [REMOTE]],
      [
        1,
        [
          section("Quick actions"),
          card("chips", {
            chips: [
              chip(
                "Film light",
                "clapperboard-play",
                call("scene.turn_on", "scene.films"),
              ),
              chip(
                "All TVs off",
                "power",
                call("media_player.turn_off", [
                  "media_player.television",
                  "media_player.apple_tv",
                ]),
              ),
              chip("Lights off", "lightbulb", call("light.turn_off", ALL)),
            ],
          }),
        ],
      ],
    ],
  ],
  more: [
    2,
    [
      [2, [card("section", { variant: "page", label: "More" })]],
      [
        1,
        [
          section("Who is home"),
          card("presence", {
            people: ["person.robin", "person.sam"],
            title: false,
            count: false,
          }),
          section("Settings"),
          card("rows", {
            rows: [
              {
                entity: "input_boolean.alarm",
                name: "Alarm",
                icon: "solar:alarm-bold-duotone",
                tap_action: {
                  action: "navigate",
                  navigation_path: at("alarm"),
                },
              },
              {
                entity: "input_boolean.kitchen_motion_light",
                name: "Kitchen light",
                icon: "solar:chef-hat-bold-duotone",
                secondary: "Turns on when you walk in",
                tap_action: {
                  action: "navigate",
                  navigation_path: at("kitchen"),
                },
              },
            ],
          }),
        ],
      ],
      [
        1,
        [
          section("Sensors"),
          card("rows", {
            rows: [
              { entity: "sensor.kitchen_temperature", name: "Inside" },
              {
                entity: "binary_sensor.kitchen_motion",
                name: "Motion",
                related: ["input_boolean.kitchen_motion_light"],
              },
            ],
          }),
          section("Behind the scenes"),
          card("rows", {
            rows: [
              {
                domain: "automation",
                name: "Automations",
                icon: "solar:bolt-bold-duotone",
              },
              {
                entity: "sensor.backup_last_successful_automatic_backup",
                name: "Backup",
                icon: "solar:server-bold-duotone",
              },
              {
                name: "System",
                icon: "solar:cpu-bold-duotone",
                secondary: "Memory, storage and network",
                tap_action: {
                  action: "navigate",
                  navigation_path: at("system"),
                },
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

/** One page, ready to show. */
export function renderPage(
  name,
  { hass = homeHass(name === "tv" ? TV_ON : {}) } = {},
) {
  const [columns, sections] = PAGES[name];
  const shown = sections.map(([span, cards, only]) => {
    const part = element(
      "div",
      "section",
      cards.map((c) => {
        const { grid_options: asked, ...config } = c;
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
