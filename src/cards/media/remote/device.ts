/* Pure device accessors over (hass, device): the resolved command family, icon, on/off
 * state, per-key command string, supported-features bits, and the source/favourite chip
 * lists. No element state, so unit-testable. */
import type { ActionConfig } from "@shared/actions";
import { entityPosition } from "@shared/time";
import { isUnavail } from "@shared/util";
import type { HomeAssistant, HassEntity } from "@/types/home-assistant";

import {
  COMMANDS,
  PLATFORM_DEVICE,
  DEVICE_ICON,
  SPEAKER_ICON,
  OFF_STATES,
  MF_SEEK,
} from "./const";
import type { ChipItem } from "./const";
import type { RemoteDevice } from "./config";
import type { PlaybackInfo } from "./touchpad-controller";

/** The device's command family: explicit `device:` wins, else the resolved platform, else generic. */
export function deviceKind(
  d: RemoteDevice,
  platform: Map<string, string>,
): string {
  return (
    d.device ||
    (d.entity ? PLATFORM_DEVICE[platform.get(d.entity) || ""] : "") ||
    "generic"
  );
}

/** The device's icon: explicit `icon:` wins, else a TV/gamepad by kind, else a speaker. */
export function deviceIcon(d: RemoteDevice, kind: string): string {
  if (d.icon) return d.icon;
  if (!d.entity) return SPEAKER_ICON;
  return DEVICE_ICON[kind] || DEVICE_ICON.generic;
}

/** The command string for a logical key: `commands:` override, else the kind's map (undefined = can't). */
export function cmdFor(
  d: RemoteDevice,
  kind: string,
  key: string,
): string | undefined {
  const override = (d.commands || {})[key];
  if (override != null) return override;
  return (COMMANDS[kind] || {})[key];
}

/**
 * True when the device reports a non-off state. The media_player wins when there is
 * one: an Apple TV's remote entity is `on` whenever Home Assistant is *connected*,
 * even while the box sleeps — only its media_player knows the power state.
 */
export function isDeviceOn(
  hass: HomeAssistant | undefined,
  d: RemoteDevice,
): boolean {
  const st =
    (d.media_player && hass && hass.states[d.media_player]) ||
    (d.entity && hass && hass.states[d.entity]);
  return st ? !OFF_STATES.includes(st.state) : false;
}

/** One step of a power-button press, executed in order by the element. */
export type PowerStep =
  | { kind: "call"; domain: string; service: string; entity: string }
  | { kind: "wait_on"; entity: string; timeoutMs: number }
  | { kind: "action"; action: ActionConfig }
  | { kind: "key" };

/** How long a wake waits for Home Assistant to reconnect to an Apple TV. */
export const RECONNECT_TIMEOUT_MS = 10000;

const call = (entity: string, service: string): PowerStep => ({
  kind: "call",
  domain: entity.split(".")[0],
  service,
  entity,
});

// Wake an Apple TV the way the iOS remote does: media_player.turn_on (pyatv
// power.turn_on over Companion). It's a no-op while Home Assistant is disconnected
// — the apple_tv remote entity's turn_on/turn_off only (re)connect — so reconnect
// first and wait for it when the remote reports `off`.
function wakeAppleTv(
  hass: HomeAssistant | undefined,
  mp: string,
  remote: string | undefined,
): PowerStep[] {
  const steps: PowerStep[] = [];
  if (remote && hass?.states[remote]?.state === "off") {
    steps.push(call(remote, "turn_on"), {
      kind: "wait_on",
      entity: remote,
      timeoutMs: RECONNECT_TIMEOUT_MS,
    });
  }
  steps.push(call(mp, "turn_on"));
  return steps;
}

/**
 * The service calls a power-button press makes for `d`. Direction follows
 * {@link isDeviceOn}. A per-device `power_on` / `power_off` (an entity id or an HA
 * action) overrides that direction; an entity id that is another configured Apple
 * TV's media_player is woken the Apple TV way, so a TV that follows its Apple TV
 * over HDMI-CEC can be switched on from its own page.
 * @param hass — current hass
 * @param d — the device whose button was pressed
 * @param kind — its resolved command family
 * @param devices — every configured device (to recognise Apple TV targets)
 * @param kindOf — resolves another device's command family
 */
export function powerPlan(
  hass: HomeAssistant | undefined,
  d: RemoteDevice,
  kind: string,
  devices: RemoteDevice[],
  kindOf: (x: RemoteDevice) => string,
): PowerStep[] {
  const on = isDeviceOn(hass, d);
  const service = on ? "turn_off" : "turn_on";
  const override = on ? d.power_off : d.power_on;
  if (override && typeof override === "object")
    return [{ kind: "action", action: override }];
  if (typeof override === "string") {
    const atv = devices.find(
      (x) => x.media_player === override && kindOf(x) === "appletv",
    );
    if (atv && !on) return wakeAppleTv(hass, override, atv.entity);
    return [call(override, service)];
  }
  if (kind === "appletv" && d.media_player)
    return on
      ? [call(d.media_player, "turn_off")]
      : wakeAppleTv(hass, d.media_player, d.entity);
  if (kind === "philips" && d.media_player)
    return [call(d.media_player, service)];
  if (kind === "appletv" || kind === "philips")
    return d.entity ? [call(d.entity, service)] : [];
  return [{ kind: "key" }];
}

/** True when the device's primary entity (remote if present, else media_player) is unavailable. */
export function deviceUnavail(
  hass: HomeAssistant | undefined,
  d: RemoteDevice,
): boolean {
  const id = d.entity || d.media_player;
  const st = (id && hass && hass.states[id]) || null;
  return isUnavail(st);
}

/**
 * The entity id whose volume this device's volume row drives: `volume_entity` when
 * set, else the device's own `media_player`.
 * @param d — the device
 */
export function volumeEntityId(d: RemoteDevice): string | undefined {
  return d.volume_entity || d.media_player;
}

/**
 * True when the volume row is driven by a player other than the device's own — the
 * signal that the device's own remote volume keys must not be used.
 * @param d — the device
 */
export function volumeDelegated(d: RemoteDevice): boolean {
  return !!d.volume_entity && d.volume_entity !== d.media_player;
}

/** The level a volume player reports, in percent (0 without one). */
export function volumeLevel(mp: HassEntity | null): number {
  const level = mp?.attributes.volume_level;
  return level != null ? Math.round(Number(level) * 100) : 0;
}

/** Now-playing summary a header/hero can render without re-deriving it. */
export interface NowPlaying {
  /** Primary line: media title, else app, else source. */
  title: string;
  /** Secondary line: artist/series when there's a title, else app/source. */
  subtitle: string;
  /** Cover art URL (`entity_picture`), or null. */
  art: string | null;
  /** True while the player is actively playing. */
  playing: boolean;
  /** True when there's real media on (a title or an app), vs merely powered on. */
  active: boolean;
}

/** Derive the now-playing summary from a media_player (all-empty when null). */
export function nowPlaying(mp: HassEntity | null): NowPlaying {
  const a = (mp?.attributes ?? {}) as Record<string, unknown>;
  const str = (v: unknown): string => (typeof v === "string" ? v : "");
  const title = str(a.media_title) || str(a.app_name) || str(a.source);
  const subtitle = a.media_title
    ? str(a.media_artist) ||
      str(a.media_series_title) ||
      str(a.app_name) ||
      str(a.source)
    : "";
  return {
    title,
    subtitle,
    art: str(a.entity_picture) || null,
    playing: mp?.state === "playing",
    active: !!(a.media_title || a.app_name),
  };
}

/** True when a media_player advertises a supported_features bit. */
export function mpSupports(mp: HassEntity | null, bit: number): boolean {
  // eslint-disable-next-line no-bitwise -- supported_features is a bitmask
  return (((mp && mp.attributes.supported_features) || 0) & bit) === bit;
}

/**
 * Live playback for the touchpad scrub gesture: null only without a media_player.
 * `seekable` requires the SEEK bit AND a usable position/duration (drift-corrected
 * while playing); unseekable players (Netflix reports no timeline to pyatv) still
 * report their state so the controller can choose the press-scrub transport.
 */
export function playbackInfo(mp: HassEntity | null): PlaybackInfo | null {
  if (!mp) return null;
  const a = mp.attributes;
  const lp = mpSupports(mp, MF_SEEK) ? entityPosition(mp) : null;
  // The foreground app's bundle id — the only reliable "is an app open?" signal for
  // Netflix-class apps, which report `idle` (no timeline) even while paused. "" on
  // the tvOS home screen; the scrub gate uses it to pick native touch over nav.
  const appId = typeof a.app_id === "string" ? a.app_id : "";
  return lp
    ? { state: mp.state, appId, seekable: true, pos: lp.pos, dur: lp.dur }
    : { state: mp.state, appId, seekable: false, pos: NaN, dur: NaN };
}

/** All source chips for a device: the player's `source_list` when `auto`, else the configured list. */
export function allSources(d: RemoteDevice, mp: HassEntity | null): ChipItem[] {
  if (!d.sources) return [];
  return d.sources === "auto"
    ? ((mp && mp.attributes.source_list) || []).map((s: string) => ({
        name: s,
        source: s,
      }))
    : d.sources.map((s) =>
        typeof s === "string" ? { name: s, source: s } : s,
      );
}

/** The favourite subset of sources (in `favourites:` order), or null when none configured. */
export function favSources(
  favourites: string[] | undefined,
  all: ChipItem[],
): ChipItem[] | null {
  if (!Array.isArray(favourites) || !favourites.length) return null;
  const byValue = new Map(all.map((s) => [s.source || s.name, s]));
  return favourites.map((f) => byValue.get(f) || { name: f, source: f });
}
