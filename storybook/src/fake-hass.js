/* A stand-in for Home Assistant: the states it is given, service calls that change them as
 * Home Assistant would, and answers to what the cards ask. */

const listeners = new Set();

/** `cb` runs after every service call, so a story can hand its cards the new states. */
export function onLiveUpdate(cb) {
  listeners.add(cb);
}

function apply(states, domain, service, data) {
  [].concat(data.entity_id ?? []).forEach((id) => {
    if (!states[id]) return;
    // A new object, as Home Assistant gives: the cards see by that what changed.
    const st = { ...states[id], attributes: { ...states[id].attributes } };
    states[id] = st;
    const a = st.attributes;
    // The position counts from the moment it was reported.
    const moved = () => {
      if (a.media_position != null)
        a.media_position_updated_at = new Date().toISOString();
    };
    if (domain === "light" && service === "turn_on") {
      st.state = "on";
      if (data.brightness != null) a.brightness = data.brightness;
      if (data.brightness_pct != null)
        a.brightness = Math.round(data.brightness_pct * 2.55);
      if (data.hs_color) {
        a.hs_color = data.hs_color;
        a.color_mode = "hs";
        delete a.color_temp_kelvin;
      }
      if (data.rgb_color) a.rgb_color = data.rgb_color;
      if (data.color_temp_kelvin != null) {
        a.color_temp_kelvin = data.color_temp_kelvin;
        a.color_mode = "color_temp";
        delete a.hs_color;
        delete a.rgb_color;
      }
    } else if (domain === "light" && service === "turn_off") {
      st.state = "off";
    } else if (
      [
        "homeassistant",
        "switch",
        "input_boolean",
        "fan",
        "automation",
        "script",
      ].includes(domain)
    ) {
      if (service === "toggle") st.state = st.state === "on" ? "off" : "on";
      else if (service === "turn_on") st.state = "on";
      else if (service === "turn_off") st.state = "off";
    } else if (
      (domain === "input_number" || domain === "number") &&
      service === "set_value"
    ) {
      st.state = String(data.value);
    } else if (
      (domain === "input_select" || domain === "select") &&
      service === "select_option"
    ) {
      st.state = data.option;
    } else if (domain === "climate" && service === "set_temperature") {
      if (data.temperature != null) a.temperature = data.temperature;
    } else if (domain === "climate" && service === "set_hvac_mode") {
      st.state = data.hvac_mode;
    } else if (domain === "media_player") {
      if (service === "media_play_pause") {
        st.state = st.state === "playing" ? "paused" : "playing";
        moved();
      } else if (service === "media_play") {
        st.state = "playing";
        moved();
      } else if (service === "media_pause") {
        st.state = "paused";
        moved();
      } else if (service === "media_seek" && data.seek_position != null) {
        a.media_position = data.seek_position;
        a.media_position_updated_at = new Date().toISOString();
      } else if (service === "turn_off") {
        st.state = "off";
      } else if (service === "media_stop") {
        // A speaker that stops is idle, not off.
        st.state = "idle";
      } else if (service === "volume_set" && data.volume_level != null) {
        a.volume_level = data.volume_level;
      } else if (service === "select_source" && data.source) {
        a.source = data.source;
      }
    } else if (domain === "scene" && service === "turn_on") {
      a.last_activated = new Date().toISOString();
    }
    st.last_changed = new Date().toISOString();
    st.last_updated = st.last_changed;
  });
  listeners.forEach((cb) => cb());
}

// 24 hours around the state of each sensor, the same wave every time.
const wave = (states, msg) =>
  Object.fromEntries(
    (msg.entity_ids ?? []).map((id) => {
      const state = Number(states[id]?.state);
      const base = Number.isFinite(state) ? state : 20;
      const height = Math.abs(base) * 0.05 + 0.6;
      return [
        id,
        Array.from({ length: 24 }, (_, hour) => ({
          s: (base + Math.sin(hour / 3) * height + (hour - 12) * 0.03).toFixed(
            2,
          ),
          lu: (Date.now() - (23 - hour) * 3600e3) / 1000,
        })),
      ];
    }),
  );

const ago = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;

// How Home Assistant itself writes a state, in English.
function formatEntityState(st) {
  if (!st) return "";
  const { device_class: kind, unit_of_measurement: unit } = st.attributes;
  if (kind === "motion") return st.state === "on" ? "Detected" : "Clear";
  const time = kind === "timestamp" ? Date.parse(st.state) : NaN;
  if (!Number.isNaN(time)) {
    const minutes = Math.max(0, Math.round((Date.now() - time) / 6e4));
    if (minutes < 60) return ago(minutes, "minute");
    const hours = Math.round(minutes / 60);
    return hours < 24 ? ago(hours, "hour") : ago(Math.round(hours / 24), "day");
  }
  const n = Number(st.state);
  if (Number.isFinite(n)) return unit ? `${n} ${unit}` : `${n}`;
  return st.state;
}

/** The same Home Assistant, with a 12-hour clock in the profile. */
export const twelveHours = (hass) => ({
  ...hass,
  locale: { ...hass.locale, time_format: "12" },
});

/**
 * A Home Assistant with `states` in it; an entry that is null is left out. `answers` holds, per
 * type of question, what the websocket answers; without one the history is a wave and the rest
 * is empty. `bridge` is a home with Fibbers Bridge, which takes the touches for an Apple TV.
 */
export function fakeHass(states = {}, { answers = {}, bridge = false } = {}) {
  const all = Object.fromEntries(
    Object.entries(states)
      .filter(([, st]) => st)
      .map(([id, st]) => [
        id,
        {
          entity_id: id,
          attributes: {},
          last_changed: "",
          last_updated: "",
          ...structuredClone(st),
        },
      ]),
  );
  const answer = (msg) => answers[msg.type]?.(msg);
  return {
    states: all,
    locale: { language: "en", time_format: "24" },
    user: { name: "Sam", is_admin: true },
    localize: (key) => key,
    formatEntityState,
    callService: (domain, service, data = {}) => {
      console.log("[callService]", `${domain}.${service}`, data);
      apply(all, domain, service, data);
    },
    callWS: async (msg) =>
      answer(msg) ??
      (msg.type === "history/history_during_period" ? wave(all, msg) : {}),
    connection: {
      subscribeMessage: (cb, msg) => {
        const first = answer(msg);
        if (first !== undefined) cb(first);
        return Promise.resolve(() => {});
      },
      ...(bridge
        ? {
            sendMessagePromise: async (msg) => {
              console.log("[ws]", msg.type, msg.mode, msg.x, msg.y);
              return { ok: true };
            },
          }
        : {}),
    },
    ...(bridge
      ? {
          services: {
            fibbers_bridge: { atv_touch: {}, atv_swipe: {}, atv_click: {} },
          },
        }
      : {}),
  };
}
