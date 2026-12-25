/* The lights of the invented household: three lamps in the living room, one in the kitchen,
 * the hall and the bedroom, and eleven scenes of which four belong to the living room. */
import { makeHass } from "../hass.js";

const lamp = (name, pct) => ({
  state: pct ? "on" : "off",
  attributes: {
    friendly_name: name,
    supported_color_modes: ["brightness"],
    ...(pct ? { brightness: Math.round(pct * 2.55) } : {}),
  },
});

const LIVING = ["light.floor_lamp", "light.tv_strip", "light.desk"];

const group = (name, pct, members) => {
  const { state, attributes } = lamp(name, pct);
  return { state, attributes: { ...attributes, entity_id: members } };
};

// Turned on so many minutes ago; the latest of the house and of the living room are marked.
const SCENES = [
  ["Cozy fire", 20],
  ["Relax", 45, "moon-stars"],
  ["Bright", 600],
  ["Romantic", 3000],
  ["Films", 1500],
  ["Ocean", 9000],
  ["Sunset", 4400],
  ["Read", 1600, "notebook"],
  ["Focus", 700, "lightbulb"],
  ["Night light", 1300, "moon"],
  ["Party", 20000],
];
const sceneId = (name) => `scene.${name.toLowerCase().replace(" ", "_")}`;
const ROOM_SCENES = ["Relax", "Read", "Focus", "Night light"];

export const states = {
  "light.floor_lamp": lamp("Floor lamp", 80),
  "light.tv_strip": lamp("TV strip", 80),
  "light.desk": lamp("Desk", 0),
  "light.living_room": group("Living room", 80, LIVING),
  "light.kitchen": lamp("Kitchen", 10),
  "light.hall": lamp("Hall", 0),
  "light.bedroom": {
    state: "unavailable",
    attributes: { friendly_name: "Bedroom" },
  },
  "light.all_lights": group("All lights", 57, [
    ...LIVING,
    "light.kitchen",
    "light.hall",
    "light.bedroom",
  ]),
  ...Object.fromEntries(
    SCENES.map(([name, minutes, icon]) => [
      sceneId(name),
      {
        state: new Date(Date.now() - minutes * 6e4).toISOString(),
        attributes: {
          friendly_name: name,
          ...(icon ? { icon: `solar:${icon}-bold-duotone` } : {}),
        },
      },
    ]),
  ),
};

export const answers = {};

/** The registry of Home Assistant: which lamps and scenes are in the living room. */
export const hass = {
  entities: Object.fromEntries(
    ["light.living_room", ...LIVING, ...ROOM_SCENES.map(sceneId)].map((id) => [
      id,
      { area_id: "living_room" },
    ]),
  ),
};

const PEOPLE = {
  "person.robin": { state: "home", attributes: { friendly_name: "Robin" } },
  "person.sam": { state: "home", attributes: { friendly_name: "Sam" } },
};

/**
 * A Home Assistant with only these lights, scenes and the two people in it. `patch` changes
 * states, null takes one out. A call to a group reaches its lamps, as it does in a house.
 */
export function lightsHass(patch = {}) {
  const base = makeHass();
  Object.keys(base.states).forEach((id) => delete base.states[id]);
  Object.entries({ ...states, ...PEOPLE, ...patch }).forEach(([id, st]) => {
    if (st)
      base.states[id] = {
        entity_id: id,
        last_changed: "",
        last_updated: "",
        ...JSON.parse(JSON.stringify(st)),
      };
  });
  const reached = (id) => base.states[id]?.state !== "unavailable";
  const calls = [];
  return {
    ...base,
    ...hass,
    calls,
    callService: (domain, service, data = {}) => {
      calls.push([`${domain}.${service}`, data]);
      const ids = [].concat(data.entity_id ?? []);
      const all = [
        ...ids,
        ...ids.flatMap((id) => base.states[id]?.attributes.entity_id ?? []),
      ].filter(reached);
      if (service !== "toggle")
        return base.callService(domain, service, { ...data, entity_id: all });
      return all.forEach((id) =>
        base.callService(
          "light",
          base.states[id].state === "on" ? "turn_off" : "turn_on",
          { entity_id: id },
        ),
      );
    },
  };
}
