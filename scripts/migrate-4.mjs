/* Moves a dashboard to the cards of 4.0.0.
 *
 *   node scripts/migrate-4.mjs old.yaml new.yaml
 *
 * It reads the raw configuration of a dashboard (YAML or JSON), writes the new one to another file, and
 * prints what it changed and what a person has to look at. Cards of others, comments and tags such as
 * `!include` stay. An option that has no place any more is always printed, never dropped in silence. */
import { isAlias, isMap, isSeq, parseDocument, stringify, visit } from "yaml";

const PREFIX = "custom:fibbers-";

// What Home Assistant itself puts on a card.
const PLACE = [
  "grid_options",
  "layout_options",
  "view_layout",
  "visibility",
  "card_mod",
];

// Home Assistant's own tags, kept as they are.
class Tagged {
  constructor(tag, value) {
    this.tag = tag;
    this.value = value;
  }

  toString() {
    return `${this.tag} ${this.value}`;
  }
}
/** Something from another file, a secret: nobody can look in it here. */
const isTagged = (value) => value instanceof Tagged;
const TAGS = [
  "!secret",
  "!include",
  "!include_dir_list",
  "!include_dir_named",
  "!include_dir_merge_list",
  "!include_dir_merge_named",
  "!env_var",
  "!input",
].map((tag) => ({
  tag,
  identify: (value) => value instanceof Tagged && value.tag === tag,
  resolve: (text) => new Tagged(tag, text),
  stringify: ({ value }) => value.value,
}));
// Text to write as it is, for a number such as 0123.
TAGS.push({
  tag: "tag:yaml.org,2002:as-written",
  default: true,
  test: /^(?!)/,
  identify: (value) => value instanceof Tagged && !value.tag,
  resolve: (text) => text,
  stringify: ({ value }) => value.value,
});

// What a file of Home Assistant reads as something else than a text: yes, a date, 12:30.
const NOT_TEXT =
  /^(y|n|yes|no|on|off|true|false|=|<<|[-+.]?\d[\d_:.,+\-eExXbBoOa-fA-FTtZz ]*|.*\t.*)$/i;

const short = (value) =>
  typeof value === "object" && !isTagged(value)
    ? JSON.stringify(value)
    : String(value);

const gone = (value) => `${short(value)} isn't used any more`;

const NO = ["no", "off", "false"];
const YES = ["yes", "on", "true"];
/** An option that is yes or no. In a file of Home Assistant `no` is a no, here it's read as a text. */
const flag = (value) => {
  if (NO.includes(value)) return false;
  return YES.includes(value) ? true : value;
};
const FLAGS = ["compact", "header", "count", "open", "absolute_time"];

const isMany = (value) => Number.isInteger(value) && value > 0;

const isObject = (value) =>
  !!value && Object.getPrototypeOf(value) === Object.prototype;

/** The items of a list; what isn't one, such as an `!include`, is for a person. */
function listOf(value, name) {
  if (!Array.isArray(value)) throw new Error(`${name} isn't a list`);
  return value.filter((item) => item != null);
}

/** The options of an old card. What nobody took is in `left`. */
function read(options) {
  const left = { ...options };
  const notes = [];
  const take = (key) => {
    const value = left[key];
    delete left[key];
    return FLAGS.includes(key) ? flag(value) : value;
  };
  return {
    left,
    notes,
    take,
    /** These options, under the same names. */
    same: (...keys) =>
      Object.fromEntries(
        keys.filter((k) => k in left).map((k) => [k, take(k)]),
      ),
    say: (text) => {
      notes.push(text);
    },
    /** How many: a number above 0, or nothing. */
    many: (key) => (isMany(left[key]) ? take(key) : undefined),
  };
}

const card = (type, options) => ({
  type: PREFIX + type,
  ...Object.fromEntries(
    Object.entries(options).filter(([, value]) => value !== undefined),
  ),
});
const list = (row, more = {}) => card("list", { ...more, rows: [row] });
const part = (title) => card("title", { title, variant: "part" });

/** A light card. It takes only lamps; the old ones left the rest out. */
function light(o, options) {
  const { entity, entities, area, name, icon, size, ...more } = options;
  if (isTagged(entities)) return card("light", options);
  const asked = [entity, ...[entities ?? []].flat()].filter(Boolean);
  const isLamp = (id) => isTagged(id) || String(id).startsWith("light.");
  const lamps = asked.filter(isLamp);
  const others = asked.filter((id) => !isLamp(id));
  if (lamps.length || area) {
    others.forEach((id) => o.say(`${id} isn't a lamp: it's left out`));
    return card("light", {
      ...options,
      entities: entities && lamps.length ? lamps : undefined,
    });
  }
  others.forEach((id) => o.say(`${id} isn't a lamp: it's a row now`));
  const own = { ...(name ? { name } : {}), ...(icon ? { icon } : {}) };
  const one = others.length === 1;
  if (others.length)
    Object.entries({ ...(one ? {} : own), ...more }).forEach(([key, value]) =>
      o.say(`${key}: ${gone(value)}`),
    );
  return card("list", {
    rows: others.map((id) => ({ entity: id, ...(one ? own : {}) })),
  });
}

const THEMES = {
  auto: "fibbers",
  "fibbers-light": "fibbers",
  "fibbers-global-light": "fibbers-global",
};

// What has a switch in a list by itself.
const SWITCHED = /^(input_boolean|switch|automation|script|light|fan)\./;

// What a device of the remote could have.
const DEVICE = [
  "entity",
  "media_player",
  "volume_entity",
  "name",
  "icon",
  "device",
  "commands",
  "dpad",
  "touchpad",
  "sources",
  "favourites",
  "controls",
  "power_on",
  "power_off",
  "typing",
];
const PADS = { swipe: "touchpad", both: "touchpad", grid: "buttons" };

/** A device of the remote, without what it has no longer. */
function remoteDevice(old, say) {
  const device = { ...old };
  const name = old.name ?? old.entity;
  const drop = (key) => {
    if (key in old) say(`${name}: ${key}: ${gone(old[key])}`);
    delete device[key];
  };
  if (PADS[old.dpad]) {
    device.dpad = PADS[old.dpad];
    say(`${name}: dpad: ${old.dpad} is ${device.dpad} now`);
  }
  if (old.touchpad?.size !== undefined) {
    const { size, ...rest } = old.touchpad;
    say(`${name}: touchpad.size: ${gone(size)}`);
    if (Object.keys(rest).length) device.touchpad = rest;
    else delete device.touchpad;
  }
  if (Array.isArray(old.sources))
    device.sources = old.sources.map((app) => {
      if (!app?.picture) return app;
      const { picture, ...rest } = app;
      say(`${name}: ${gone(`the picture of ${app.name ?? app.source}`)}`);
      return rest;
    });
  drop("icon");
  drop("controls");
  return device;
}

/** Per old card what comes in its place: one card, or a list. */
const MOVES = {
  section: (o) => {
    const page = o.take("variant") === "page";
    return card("title", {
      title: o.take("label"),
      variant: page ? undefined : "part",
      entity: page ? o.take("entity") : undefined,
    });
  },
  greeting: (o) =>
    card("title", { variant: "home", ...o.same("people", "name_from") }),
  "finance-title": (o) => card("title", o.same("page")),
  back: (o, { view }) =>
    card("title", {
      title: o.take("label") ?? view ?? "Back",
      back: o.take("fallback") ?? "/",
    }),

  chips: (o) =>
    card("buttons", {
      buttons: listOf(o.take("chips"), "chips").map((chip) => {
        const { action, active_when: active, ...rest } = chip;
        const button = { ...rest };
        const does = action ?? chip.tap_action;
        if (does) button.tap_action = does;
        // It did nothing; a button with an entity switches it.
        else if (chip.entity) button.tap_action = { action: "none" };
        if (active)
          button.active_when = {
            entity: active.entity ?? chip.entity,
            ...active,
          };
        return button;
      }),
    }),
  scene: (o) =>
    card("buttons", {
      show: o.many("favourites"),
      buttons: listOf(o.take("scenes"), "scenes").map(({ scene, ...rest }) => ({
        entity: scene,
        ...rest,
      })),
    }),
  master: (o) => {
    const confirm = o.take("confirm") === "hold";
    if (o.left.subtitle === "auto") o.take("subtitle");
    const own = typeof o.left.subtitle === "string" && o.take("subtitle");
    const asked = o.take("targets");
    const targets = isTagged(asked)
      ? asked
      : Object.fromEntries(
          Object.entries(asked ?? {}).map(([k, v]) => [k, [v ?? []].flat()]),
        );
    return card("buttons", {
      buttons: [
        {
          ...o.same("name", "icon"),
          ...(confirm ? { confirm } : {}),
          targets,
          ...(own ? { secondary: own } : {}),
        },
      ],
    });
  },
  select: (o) => {
    const mode = o.take("mode");
    const header = o.take("header");
    const buttons =
      mode === "chips" || (header === false && mode !== "dropdown");
    if (!buttons) return list(o.same("entity", "name", "icon", "player"));
    const name = o.take("name");
    // It showed six, and a button for the rest.
    const show = "chips_max" in o.left ? o.many("chips_max") : 6;
    const { entity } = o.left;
    const under = card("buttons", { ...o.same("entity", "player"), show });
    if (header === false) return under;
    if (!name) o.say(`has no heading now: that was the name of ${entity}`);
    return name ? [part(name), under] : under;
  },

  rows: (o) => card("list", o.same("rows")),
  entities: (o) =>
    card("list", {
      ...o.same("title", "filters", "exclude", "sort", "secondary", "empty"),
      max: o.many("max"),
    }),
  toggle: (o) => {
    const row = o.same(
      "entity",
      "name",
      "icon",
      "secondary",
      "secondary_entity",
      "confirm",
    );
    if (!SWITCHED.test(row.entity)) row.control = "switch";
    return list(row);
  },
  datetime: (o) => list(o.same("entity", "name", "icon")),
  presence: (o) => {
    const people = o.take("people");
    if (flag(o.take("title")) !== false)
      o.say(
        'the heading is gone: put a title card above it, or give it a "title"',
      );
    if (o.left.count === false) o.take("count");
    return card("list", {
      columns: 2,
      ...(people
        ? { rows: listOf(people, "people").map((entity) => ({ entity })) }
        : { filters: [{ domain: "person" }] }),
    });
  },
  "plan-links": () =>
    card("list", {
      rows: ["savings", "bills", "coming_in"].map((window) => ({ window })),
    }),
  backup: (o) =>
    list({
      kind: "backup",
      ...o.same("entity", "name", "result", "next", "stale_hours"),
    }),
  alert: (o) => {
    const each = o.take("variant") !== "compact";
    return list({
      kind: "needs_you",
      ...o.same("checks"),
      ...(each ? { each } : {}),
    });
  },
  alarm: (o) => {
    o.take("variant");
    return list({
      kind: "alarm",
      ...o.same(
        "time",
        "enable",
        "light_enable",
        "light_start",
        "duration",
        "brightness",
        "days",
        "radio_enable",
        "station",
        "volume",
        "status",
        "lights",
        "lights_label",
        "config_path",
        "name",
        "icon",
      ),
    });
  },
  scheduler: (o) => {
    const [time, enable, duration] = ["time", "enable", "duration"].map((k) =>
      o.take(k),
    );
    const days = listOf(o.take("days") ?? [], "days");
    const isId = (day) => /^\w+\.\w+$/.test(day);
    days
      .filter((day) => typeof day === "string" && !isId(day))
      .forEach((day) => o.say(`the day ${day} was only a word: it has no row`));
    o.say(
      "is now a list with a row for each helper: see if the names are right",
    );
    return card("list", {
      title: o.take("name"),
      rows: [
        enable && { entity: enable },
        { entity: time },
        duration && { entity: duration, control: "stepper" },
        ...days
          .filter((day) => typeof day !== "string" || isId(day))
          .map((day) => (typeof day === "string" ? { entity: day } : day)),
      ].filter(Boolean),
    });
  },

  number: (o) =>
    card("value", o.same("entity", "name", "icon", "unit", "step", "mode")),
  climate: (o) => card("value", o.same("entity", "name")),

  room: (o) => {
    const more = o.same(
      "name",
      "icon",
      "entities",
      "area",
      "scenes",
      "temperature_entity",
      "humidity_entity",
    );
    return light(o, { size: "small", ...more });
  },
  "light-group": (o) => {
    const more = o.same("entity", "name", "icon", "scenes");
    // A group finds its own lamps.
    return light(o, more.entity ? more : { ...o.same("entities"), ...more });
  },
  "light-row": (o) => {
    o.take("compact"); // only had less room around it
    return light(o, o.same("entity", "name", "icon"));
  },
  "light-detail": (o) => {
    const entity = o.take("entity");
    const siblings = listOf(o.take("siblings") ?? [], "siblings");
    o.say("the wheel is in a window now: a tap on the name opens it");
    return light(o, {
      ...(siblings.length
        ? { entities: [...new Set([entity, ...siblings])] }
        : { entity }),
      ...o.same("name", "icon", "favourites_entity"),
    });
  },

  stat: (o) => {
    const [name, icon, sub] = ["name", "icon", "sub"].map((k) => o.take(k));
    if (!o.left.entity) {
      o.say("has no entity: it's a row with only this text now");
      const number = [o.take("value"), o.take("unit")].filter((v) => v != null);
      return list({
        ...(name ? { name } : {}),
        ...(icon ? { icon } : {}),
        secondary: [number.join(" "), sub].filter(Boolean).join(", "),
        ...o.same("tap_action"),
      });
    }
    return card("sensor", {
      ...o.same("entity"),
      name,
      icon,
      secondary: sub,
      ...o.same("unit", "decimals", "absolute_time", "tap_action"),
    });
  },
  graph: (o) => {
    o.take("variant");
    if (!o.left.entity) return [];
    return card("sensor", {
      ...o.same("entity", "name", "icon", "unit", "decimals"),
      graph: true,
    });
  },
  weather: (o) => {
    o.take("variant");
    return card("sensor", o.same("entity", "name"));
  },
  sysmon: (o) => {
    const title = o.take("title");
    const graph = o.take("graph");
    return [
      ...(title ? [part(title)] : []),
      card("sensor", {
        bars: true,
        metrics: listOf(o.take("metrics"), "metrics").map(
          ({ label, ...metric }) => ({
            ...(label ? { name: label } : {}),
            ...metric,
          }),
        ),
      }),
      ...(graph ? [card("sensor", { entity: graph, graph: true })] : []),
    ];
  },

  media: (o) => {
    const favourites = o.take("favourites");
    return card("player", {
      ...o.same("entity", "name", "compact", "group"),
      favourites:
        favourites &&
        listOf(favourites, "favourites").map(({ thumbnail, ...rest }) => {
          if (thumbnail)
            o.say(`${gone(`the picture of ${rest.name ?? "a favourite"}`)}`);
          return rest;
        }),
    });
  },

  remote: (o) => {
    if (isTagged(o.left.devices)) throw new Error("devices isn't a list");
    const many = o.left.devices?.length > 0;
    const all = many ? o.take("devices") : [o.same(...DEVICE)];
    const players = all.filter((d) => !d.entity && d.media_player);
    const kept = all
      .filter((d) => !players.includes(d))
      .map((d) => remoteDevice(d, o.say));
    const after = players.map(({ media_player: entity, name, ...rest }) => {
      const known = name ?? entity;
      const where = kept.length ? "a player under it" : "a player";
      o.say(`${known} has no remote: it's ${where} now`);
      Object.entries(rest).forEach(([key, value]) =>
        o.say(`${known}: ${key}: ${gone(value)}`),
      );
      return card("player", { entity, name });
    });
    if (!kept.length) return after;
    const more = o.same(
      "shortcuts",
      "remember",
      "auto_select",
      "keyboard",
      "haptics",
      "debug",
    );
    const devices = many ? { devices: kept } : kept[0];
    return [card("remote", { ...devices, ...more }), ...after];
  },

  collapse: (o, at) => {
    o.say("doesn't fold any more: its cards stand under a title");
    const cards = at.inside(listOf(o.take("cards") ?? [], "cards"));
    return [part(o.take("title")), ...cards];
  },
  sheet: (o, at) => {
    const cards = at.inside(listOf(o.take("cards") ?? [], "cards"));
    const { id, title } = o.same("id", "title");
    o.say(
      `the sheet "${title ?? id}" is gone; this was in it:\n${stringify(cards, { customTags: TAGS }).trimEnd()}`,
    );
    return [];
  },
};

/** What a card that stays has no longer. */
const STAYS = {
  nav: (o) => {
    const { theme } = o.left;
    if (!THEMES[theme]) return;
    o.left.theme = THEMES[theme];
    o.say(`theme: ${theme} is ${THEMES[theme]} now: the cards are always dark`);
  },
  goal: (o) => {
    const { variant } = o.left;
    if (variant === "compact") o.take("variant");
  },
  accounts: (o) => {
    if (o.left.variant === "compact") o.take("variant");
  },
};
const GONE = {
  nav: () => [],
  goal: (o) => o.left.variant && o.left.variant !== "home" && ["variant"],
  accounts: (o) => o.left.variant && ["variant"],
};

const isFibbers = (value) =>
  isObject(value) && String(value.type ?? "").startsWith(PREFIX);

const isEmpty = ({ type, entity, buttons, rows, filters, metrics }) =>
  (type === `${PREFIX}buttons` && !entity && !buttons?.length) ||
  (type === `${PREFIX}list` &&
    ![rows, filters].some((of) => isTagged(of) || of?.length)) ||
  (type === `${PREFIX}sensor` && !entity && !metrics?.length);

/** Both conditions; one from another file can't be put together with more. */
function together(outer, inner) {
  if (!inner) return outer;
  return [...listOf(outer, "visibility"), ...listOf(inner, "visibility")];
}

/** Where a card stands and who sees it goes for all it becomes. */
const placed = (cards, { visibility, ...place }) =>
  cards.map((one) => ({
    ...one,
    ...Object.fromEntries(
      Object.entries(place).filter(([key]) => !(key in one)),
    ),
    ...(visibility ? { visibility: together(visibility, one.visibility) } : {}),
  }));

/** Where there is room for one card. */
const single = (cards) =>
  cards.length === 1 ? cards[0] : { type: "vertical-stack", cards };

function moveCard(old, name, at, again) {
  const move = MOVES[name];
  const { type, ...options } = old;
  const o = read(options);
  const place = o.same(...PLACE);
  // Everything in it, at any depth.
  const cardsOf = (child) => {
    const { cards, notes } = again(child);
    notes.forEach((note) => o.say(`${child.type}: ${note}`));
    return cards;
  };
  const inside = (value) => {
    if (Array.isArray(value))
      return value.flatMap((item) =>
        isFibbers(item) ? cardsOf(item) : [inside(item)],
      );
    if (isFibbers(value)) return single(cardsOf(value));
    if (!isObject(value)) return value;
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, inside(item)]),
    );
  };
  let cards;
  let { left } = o;
  if (move) cards = [move(o, { ...at, inside })].flat();
  else {
    STAYS[name](o);
    left = o.same(...(GONE[name](o) || []));
    cards = [{ type, ...o.left }];
  }
  if (cards.some(isEmpty)) o.say("had nothing to show: it's gone");
  else if (!cards.length && name === "graph")
    o.say("has no entity, so nothing to show: it's gone");
  Object.entries(left).forEach(([key, value]) =>
    o.say(`${key}: ${gone(value)}`),
  );
  const kept = cards.filter((one) => !isEmpty(one));
  return { cards: placed(kept, place), notes: o.notes };
}

/**
 * The cards that come in the place of an old one, and what a person has to know about it.
 * @param old — the configuration of the card
 * @param at — the title of its `view`
 */
export function migrateCard(old, at = {}) {
  const name = isFibbers(old) ? old.type.slice(PREFIX.length) : "";
  if (!MOVES[name] && !(name in GONE)) return { cards: [old], notes: [] };
  try {
    return moveCard(old, name, at, (child) => migrateCard(child, at));
  } catch (e) {
    return {
      cards: [old],
      notes: [`stays as it was, move it by hand: ${e.message}`],
    };
  }
}

// ---- a whole dashboard ------------------------------------------------------

// The order of the options doesn't matter.
const sorted = (o) => JSON.stringify(Object.entries(o).sort());
const same = (a, b) => sorted(a) === sorted(b);

/** "Home, section 2, card 3": where a node is, for a person. */
function whereIs(path) {
  const names = { views: "view", sections: "section", cards: "card" };
  const words = [];
  path.forEach((node, i) => {
    if (!isSeq(node)) return;
    const next = path[i + 1];
    const kind = names[path[i - 1]?.key?.value];
    if (!kind || !next) return;
    const title = kind === "view" && isMap(next) && next.get("title");
    words.push(title || `${kind} ${node.items.indexOf(next) + 1}`);
  });
  return words.join(", ") || "the dashboard";
}

const viewOf = (path) => {
  const i = path.findIndex((node) => node?.key?.value === "views");
  const view = i >= 0 ? path[i + 2] : undefined;
  return isMap(view) ? view.get("title") : undefined;
};

/** The comments in a card, which its new one can't have. */
function commentsIn(node) {
  const found = [];
  visit(node, (_, n) => {
    const own = n === node ? [n.comment] : [n?.commentBefore, n?.comment];
    found.push(...own.filter(Boolean));
  });
  return found.map((text) => text.trim());
}

// An anchor can be used as often as you like.
const jsOf = (node, doc) => node.toJS(doc, { maxAliasCount: -1 });

const mergeKey = ({ key }) =>
  key?.value === "<<" || typeof key?.value === "symbol";

/** A copy that can stand by itself. */
function plainCopy(node) {
  const copy = node.clone();
  visit(copy, {
    Node: (_, one) => {
      delete one.anchor;
    },
  });
  return copy;
}

/** What a map has, also what it takes over: its own first, then the first it names. */
function pairsOf(map, doc) {
  const found = new Map();
  const add = (pair) => {
    const key = pair.key?.value;
    if (!found.has(key)) found.set(key, pair);
  };
  map.items.filter((pair) => !mergeKey(pair)).forEach(add);
  map.items.filter(mergeKey).forEach(({ value }) => {
    const from = isSeq(value) ? value.items : [value];
    from
      .map((node) => (isAlias(node) ? node.resolve(doc) : node))
      .filter(isMap)
      .forEach((node) => pairsOf(node, doc).forEach(add));
  });
  return [...found.values()];
}

/** Whether a map is one of our cards. */
const isOurs = (node, doc) =>
  isMap(node) &&
  pairsOf(node, doc).some(
    ({ key, value }) =>
      key?.value === "type" && String(value?.value ?? "").startsWith(PREFIX),
  );

/** Writes out what refers to something in a card, as the card may change. */
function writeOut(doc, say) {
  // First what takes over from a card, or is one that takes over.
  visit(doc, {
    Map(_, node, path) {
      const merges = node.items.filter(mergeKey);
      const from = merges
        .flatMap(({ value }) => (isSeq(value) ? value.items : [value]))
        .map((one) => (isAlias(one) ? one.resolve(doc) : one));
      if (![node, ...from].some((one) => one && isOurs(one, doc))) return;
      if (!merges.length) return;
      merges
        .flatMap(({ key, value }) => [key.commentBefore, value?.comment])
        .filter(Boolean)
        .forEach((text) =>
          say([...path, node], `a comment is gone: ${text.trim()}`),
        );
      node.items = pairsOf(node, doc).map((pair) =>
        node.items.includes(pair) ? pair : plainCopy(pair),
      );
    },
  });
  // Then what points into a card, or to a card that becomes none or more.
  const moving = new Set();
  visit(doc, {
    Map(_, node) {
      if (!isOurs(node, doc)) return;
      visit(node, {
        Node: (_key, inner) => {
          if (inner.anchor && inner !== node) moving.add(inner.anchor);
        },
      });
      if (!node.anchor) return;
      const old = jsOf(node, doc);
      // A way back has the name of its page, so it's another card on each.
      const named = old.type === `${PREFIX}back` && !old.label;
      if (named || migrateCard(old).cards.length !== 1) moving.add(node.anchor);
    },
  });
  visit(doc, {
    Alias: (_, node) =>
      moving.has(node.source) ? plainCopy(node.resolve(doc)) : undefined,
  });
}

/** How every word and number in a node was written, by its key and by itself. */
function writingOf(node, doc, found = new Map()) {
  visit(node, {
    Scalar(key, one, path) {
      if (key === "key") return;
      const parent = path.at(-1);
      const { type, source, value } = one;
      const at = JSON.stringify(value);
      found.set(`${parent?.key?.value ?? ""}=${at}`, { type, source });
      if (!found.has(at)) found.set(at, { type, source });
    },
    Alias: (_, one) => {
      const target = one.resolve(doc);
      if (target) writingOf(target, doc, found);
    },
  });
  return found;
}

const isNumber = ({ value, source }) =>
  typeof value === "number" && source && String(value) !== source;

/** A new node with the words of the old one as they were written: 0123, no, "no". */
function writeLike(node, writing) {
  visit(node, {
    Scalar(key, one, path) {
      if (key === "key") return;
      const { value } = one;
      const at = JSON.stringify(value);
      const old =
        writing.get(`${path.at(-1)?.key?.value ?? ""}=${at}`) ??
        writing.get(at);
      if (typeof value === "string") {
        if (NOT_TEXT.test(value) && old?.type !== "PLAIN")
          one.type = "QUOTE_DOUBLE";
      } else if (old && isNumber({ value, source: old.source }))
        one.value = new Tagged(undefined, old.source);
    },
  });
  return node;
}

/** The page's title right after a way back is one card with it. */
function joinTitles(seq, doc, say) {
  const read = (node) => (isMap(node) ? jsOf(node, doc) : {});
  for (let i = 0; i < seq.items.length - 1; i += 1) {
    const nodes = [seq.items[i], seq.items[i + 1]];
    const [back, title] = nodes.map(read);
    const both = [back, title].every((c) => c.type === `${PREFIX}title`);
    const plain =
      !title.back &&
      !title.variant &&
      !title.page &&
      !title.visibility &&
      !nodes.some((node) => node.anchor);
    const { type, title: words, back: path, ...more } = back;
    if (both && path && plain && !Object.keys(more).length) {
      const joined = writeLike(
        doc.createNode({ ...title, back: path }),
        writingOf(seq, doc),
      );
      joined.commentBefore =
        nodes
          .map((node) => node.commentBefore)
          .filter(Boolean)
          .join("\n") || undefined;
      seq.items.splice(i, 2, joined);
      if (words !== title.title) say(nodes[0], words);
    }
  }
}

/** The numbers nobody touched, as they were written. */
function keepNumbers(doc) {
  visit(doc, {
    Scalar(_, node) {
      if (isNumber(node)) node.value = new Tagged(undefined, node.source);
    },
  });
}

/** The links to one of these sheets. */
function addresses(doc, ids) {
  const found = [];
  visit(doc, {
    Scalar(_, node) {
      if (typeof node.value !== "string") return;
      const [, id] = node.value.split("#");
      if (id && ids.has(id)) found.push(node.value);
    },
  });
  return found;
}

function migrateDocument(doc, json) {
  const changes = [];
  const notes = [];
  const jobs = [];
  const sheets = new Set();
  writeOut(doc, (path, text) => notes.push({ where: whereIs(path), text }));
  visit(doc, {
    Map(_, node, path) {
      const type = node.get("type");
      const ours = typeof type === "string" && type.startsWith(PREFIX);
      const theme = node.get("theme");
      if (!ours && THEMES[theme] && String(theme).startsWith("fibbers"))
        notes.push({
          where: whereIs([...path, node]),
          text: `theme: ${theme} is gone: the cards are always dark`,
        });
      if (!ours) return undefined;
      if (type === `${PREFIX}sheet`) sheets.add(String(node.get("id")));
      jobs.push({ node, path: [...path], type });
      return visit.SKIP; // what is in it comes along
    },
  });

  // First, as a changed card isn't in its old place any more.
  const places = jobs.map(({ path, node }) => whereIs([...path, node]));
  const links = addresses(doc, sheets);
  const lists = new Set();

  jobs.forEach(({ node, path, type }, n) => {
    const old = jsOf(node, doc);
    const { cards, notes: said } = migrateCard(old, { view: viewOf(path) });
    const say = (text) => notes.push({ where: places[n], text });
    said.forEach((text) => say(`${type.slice(7)}: ${text}`));
    if (cards.length === 1 && same(cards[0], old)) return;

    commentsIn(node).forEach((text) =>
      say(`a comment in the card is gone: ${text}`),
    );
    if (!cards.length && node.commentBefore)
      say(`a comment above the card is gone: ${node.commentBefore.trim()}`);
    changes.push({
      where: places[n],
      from: type.slice(7),
      to: cards.map((c) => String(c.type).replace("custom:", "")),
    });
    const parent = path.at(-1);
    const view = path.at(-3);
    // A panel shows only its first card.
    const panel =
      isMap(view) &&
      path.at(-2)?.key?.value === "cards" &&
      (view.get("type") === "panel" || view.get("panel") === true);
    const many = isSeq(parent) && !(panel && cards.length > 1);
    const writing = writingOf(node, doc);
    const nodes = (many ? cards : [single(cards)]).map((c) => {
      const made = doc.createNode(c, { aliasDuplicateObjects: false });
      return json ? made : writeLike(made, writing);
    });
    if (nodes[0]) {
      nodes[0].commentBefore = node.commentBefore;
      nodes[0].spaceBefore = node.spaceBefore;
      if (node.anchor) nodes[0].anchor = node.anchor;
    }
    if (isSeq(parent)) {
      parent.items.splice(parent.items.indexOf(node), 1, ...nodes);
      lists.add(parent);
    } else if (parent === doc) [doc.contents] = nodes;
    else [parent.value] = nodes;
  });
  lists.forEach((seq) =>
    joinTitles(seq, doc, (_, words) => {
      if (words !== "Back")
        notes.push({
          where: "a way back",
          text: `"${words}" is gone: the arrow stands beside the title now`,
        });
    }),
  );
  if (!json) keepNumbers(doc);

  links.forEach((address) =>
    notes.push({
      where: "a link",
      text: `${address} led to a sheet that is gone`,
    }),
  );
  return { changes, notes };
}

/**
 * A dashboard as text, moved.
 * @returns the new `text`, the `changes`, and the `notes` for a person
 */
export function migrateText(text) {
  const json = /^\s*[{[]/.test(text);
  const doc = parseDocument(text, { customTags: TAGS, merge: true });
  if (doc.errors.length) throw doc.errors[0];
  if (!isMap(doc.contents) && !isSeq(doc.contents))
    throw new Error("This isn't the configuration of a dashboard.");
  const found = migrateDocument(doc, json);
  if (!found.changes.length) return { text, ...found };
  const written = json
    ? `${JSON.stringify(doc.toJS({ maxAliasCount: -1 }), null, 2)}\n`
    : doc.toString({ lineWidth: 0, flowCollectionPadding: true });
  return {
    text: text.includes("\r\n") ? written.replaceAll("\n", "\r\n") : written,
    ...found,
  };
}

/** What was done, to read. */
export function report({ changes, notes }) {
  const lines = changes.map(
    ({ where, from, to }) =>
      `  ${where}: ${from} → ${to.join(" + ") || "gone"}`,
  );
  return [
    `Changed: ${changes.length}`,
    ...lines,
    "",
    `To look at: ${notes.length}`,
    ...notes.map(({ where, text }) => `  ${where}: ${text}`),
  ].join("\n");
}

async function main([from, to]) {
  const { existsSync, readFileSync, writeFileSync } = await import("node:fs");
  if (!from || !to) {
    console.error("Use: node scripts/migrate-4.mjs old.yaml new.yaml");
    return 1;
  }
  if (existsSync(to)) {
    console.error(`${to} is there already. Give a name that isn't used yet.`);
    return 1;
  }
  let done;
  try {
    done = migrateText(readFileSync(from, "utf8"));
  } catch (e) {
    console.error(`${from} can't be read: ${e.message}`);
    return 1;
  }
  writeFileSync(to, done.text);
  console.log(report(done));
  return 0;
}

// Only as a command: a test or a story reads this file too.
const command = globalThis.process?.argv?.[1] ?? "";
if (/migrate-4(\.mjs)?$/.test(command))
  process.exitCode = await main(process.argv.slice(2));
