/* Moves a dashboard to the cards of 4.0.0.
 *
 *   node scripts/migrate-4.mjs old.yaml new.yaml
 *
 * It reads the raw configuration of a dashboard (YAML or JSON), writes the new one to another file, and
 * prints what it changed and what a person has to look at. Cards of others, comments and tags such as
 * `!include` stay. An option that has no place any more is always printed, never dropped in silence. */
import { isMap, isSeq, parseDocument, stringify, visit } from "yaml";

const PREFIX = "custom:fibbers-";

// What Home Assistant itself puts on a card.
const PLACE = [
  "grid_options",
  "layout_options",
  "view_layout",
  "visibility",
  "card_mod",
];

const short = (value) =>
  typeof value === "object" ? JSON.stringify(value) : String(value);

const gone = (value) => `${short(value)} isn't used any more`;

/** The options of an old card. What nobody took is in `left`. */
function read(options) {
  const left = { ...options };
  const notes = [];
  const take = (key) => {
    const value = left[key];
    delete left[key];
    return value;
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

const compact = (o) => (o.take("compact") ? "small" : undefined);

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
      buttons: o.take("chips").map((chip) => {
        const { action, active_when: active, ...rest } = chip;
        const button = { ...rest };
        const does = chip.tap_action ?? action;
        if (does) button.tap_action = does;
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
      show: o.take("favourites"),
      buttons: o
        .take("scenes")
        .map(({ scene, ...rest }) => ({ entity: scene, ...rest })),
    }),
  master: (o) => {
    const confirm = o.take("confirm") === "hold";
    const subtitle = o.take("subtitle");
    const own = typeof subtitle === "string" && subtitle !== "auto";
    return card("buttons", {
      buttons: [
        {
          ...o.same("name", "icon"),
          ...(confirm ? { confirm } : {}),
          targets: o.take("targets"),
          ...(own ? { secondary: subtitle } : {}),
        },
      ],
    });
  },
  select: (o) => {
    const mode = o.take("mode");
    const header = o.take("header");
    const show = o.take("chips_max");
    if (header !== false && mode !== "chips")
      return list(o.same("entity", "name", "icon", "player"));
    o.take("icon"); // was only in the heading
    const name = o.take("name");
    const buttons = card("buttons", { ...o.same("entity", "player"), show });
    return header !== false && name ? [part(name), buttons] : buttons;
  },

  rows: (o) => card("list", o.same("rows")),
  entities: (o) =>
    card(
      "list",
      o.same(
        "title",
        "filters",
        "exclude",
        "sort",
        "secondary",
        "max",
        "empty",
      ),
    ),
  toggle: (o) =>
    list(
      o.same(
        "entity",
        "name",
        "icon",
        "secondary",
        "secondary_entity",
        "confirm",
      ),
    ),
  datetime: (o) => list(o.same("entity", "name", "icon")),
  presence: (o) => {
    const people = o.take("people");
    if (o.take("title") !== false)
      o.say(
        'the heading is gone: put a title card above it, or give it a "title"',
      );
    o.take("count");
    return card("list", {
      columns: 2,
      ...(people
        ? { rows: people.map((entity) => ({ entity })) }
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
    const days = o.take("days") ?? [];
    o.say(
      "is now a list with a row for each helper: see if the names are right",
    );
    return card("list", {
      title: o.take("name"),
      rows: [
        enable && { entity: enable },
        { entity: time },
        duration && { entity: duration, control: "stepper" },
        ...days.map((day) => (typeof day === "string" ? { entity: day } : day)),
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
    return card("light", { size: "small", ...more });
  },
  "light-group": (o) => {
    const more = o.same("entity", "name", "icon", "scenes");
    // A group finds its own lamps.
    return card(
      "light",
      more.entity ? more : { ...o.same("entities"), ...more },
    );
  },
  "light-row": (o) =>
    card("light", { ...o.same("entity", "name", "icon"), size: compact(o) }),
  "light-detail": (o) => {
    const entity = o.take("entity");
    const siblings = o.take("siblings") ?? [];
    o.say("the wheel is in a window now: a tap on the name opens it");
    return card("light", {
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
      return list({
        ...(name ? { name } : {}),
        ...(icon ? { icon } : {}),
        secondary: String(o.take("value") ?? sub ?? ""),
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
    if (!o.left.entity) o.say("has no entity: a graph needs one");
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
        metrics: o.take("metrics").map(({ label, ...metric }) => ({
          ...(label ? { name: label } : {}),
          ...metric,
        })),
      }),
      ...(graph ? [card("sensor", { entity: graph, graph: true })] : []),
    ];
  },

  media: (o) =>
    card("player", o.same("entity", "name", "compact", "group", "favourites")),

  remote: (o) => {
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
    const cards = (o.take("cards") ?? []).flatMap(at.nested);
    return [part(o.take("title")), ...cards];
  },
  sheet: (o, at) => {
    const cards = (o.take("cards") ?? []).flatMap(at.nested);
    const { id, title } = o.same("id", "title");
    o.say(
      `the sheet "${title ?? id}" is gone; this was in it:\n${stringify(cards).trimEnd()}`,
    );
    return [];
  },
};

/** What a card that stays has no longer. */
const STAYS = {
  goal: (o) => {
    const { variant } = o.left;
    if (variant === "compact") o.take("variant");
  },
  accounts: (o) => {
    if (o.left.variant === "compact") o.take("variant");
  },
};
const GONE = {
  goal: (o) => o.left.variant && o.left.variant !== "home" && ["variant"],
  accounts: (o) => o.left.variant && ["variant"],
};

/**
 * The cards that come in the place of an old one, and what a person has to know about it.
 * @param old — the configuration of the card
 * @param at — the title of its `view`
 */
export function migrateCard(old, at = {}) {
  const name = String(old?.type ?? "").startsWith(PREFIX)
    ? old.type.slice(PREFIX.length)
    : "";
  const move = MOVES[name];
  if (!move && !(name in GONE)) return { cards: [old], notes: [] };
  const { type, ...options } = old;
  const o = read(options);
  const place = o.same(...PLACE);
  const nested = (child) => {
    const inner = migrateCard(child, at);
    inner.notes.forEach((note) => o.say(`${child.type}: ${note}`));
    return inner.cards;
  };
  let cards;
  let { left } = o;
  if (move) cards = [move(o, { ...at, nested })].flat();
  else {
    STAYS[name](o);
    left = o.same(...(GONE[name](o) || []));
    cards = [{ type, ...o.left }];
  }
  Object.entries(left).forEach(([key, value]) =>
    o.say(`${key}: ${gone(value)}`),
  );
  if (cards.length) cards[0] = { ...cards[0], ...place };
  return { cards, notes: o.notes };
}

// ---- a whole dashboard ------------------------------------------------------

// Home Assistant's own tags, kept as they are.
class Tagged {
  constructor(tag, value) {
    this.tag = tag;
    this.value = value;
  }
}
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

/** The page's title right after a way back is one card with it. */
function joinTitles(seq, doc) {
  const read = (node) => (isMap(node) ? node.toJS(doc) : {});
  for (let i = 0; i < seq.items.length - 1; i += 1) {
    const [back, title] = [seq.items[i], seq.items[i + 1]].map(read);
    const both = [back, title].every((c) => c.type === `${PREFIX}title`);
    if (both && back.back && !title.back && !title.variant && !title.page) {
      const joined = doc.createNode({ ...title, back: back.back });
      joined.commentBefore = seq.items[i].commentBefore;
      seq.items.splice(i, 2, joined);
    }
  }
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

function migrateDocument(doc) {
  const changes = [];
  const notes = [];
  const jobs = [];
  const sheets = new Set();
  visit(doc, {
    Map(_, node, path) {
      const theme = node.get("theme");
      if (typeof theme === "string" && /^fibbers.*light$|^auto$/.test(theme))
        notes.push({
          where: whereIs([...path, node]),
          text: `theme: ${theme} is gone: the cards are always dark`,
        });
      const type = node.get("type");
      if (typeof type !== "string" || !type.startsWith(PREFIX))
        return undefined;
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
    const old = node.toJS(doc);
    const { cards, notes: said } = migrateCard(old, { view: viewOf(path) });
    const where = places[n];
    said.forEach((text) =>
      notes.push({ where, text: `${type.slice(7)}: ${text}` }),
    );
    if (cards.length === 1 && same(cards[0], old)) return;

    commentsIn(node).forEach((text) =>
      notes.push({ where, text: `a comment in the card is gone: ${text}` }),
    );
    changes.push({
      where,
      from: type.slice(7),
      to: cards.map((c) => String(c.type).replace("custom:", "")),
    });
    const parent = path.at(-1);
    const list = isSeq(parent);
    const fits =
      list || cards.length === 1 ? cards : [{ type: "vertical-stack", cards }];
    const nodes = fits.map((c) => doc.createNode(c));
    if (nodes[0]) {
      nodes[0].commentBefore = node.commentBefore;
      nodes[0].spaceBefore = node.spaceBefore;
      if (node.anchor) {
        nodes[0].anchor = node.anchor;
        if (nodes.length > 1)
          notes.push({
            where,
            text: `&${node.anchor} is ${nodes.length} cards now: where it's used again only the first one is there`,
          });
      }
    }
    if (list) {
      parent.items.splice(parent.items.indexOf(node), 1, ...nodes);
      lists.add(parent);
    } else [parent.value] = nodes;
  });
  lists.forEach((seq) => joinTitles(seq, doc));

  links.forEach((address) =>
    notes.push({
      where: "a link",
      text: `${address} led to a sheet that is gone`,
    }),
  );
  visit(doc, {
    Alias(_, node) {
      if (!node.resolve(doc))
        notes.push({
          where: "the file",
          text: `*${node.source} points to a card that is gone`,
        });
    },
  });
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
  const found = migrateDocument(doc);
  if (!found.changes.length) return { text, ...found };
  return {
    text: json
      ? `${JSON.stringify(doc.toJS(), null, 2)}\n`
      : doc.toString({ lineWidth: 0, flowCollectionPadding: true }),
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
  const done = migrateText(readFileSync(from, "utf8"));
  writeFileSync(to, done.text);
  console.log(report(done));
  return 0;
}

// Only as a command: a test or a story reads this file too.
const command = globalThis.process?.argv?.[1] ?? "";
if (/migrate-4(\.mjs)?$/.test(command))
  process.exitCode = await main(process.argv.slice(2));
