/* What a media player says about itself. */
import type { HassEntity } from "@/types/home-assistant";

/** The bits of MediaPlayerEntityFeature in Home Assistant. */
const FEATURES = {
  PAUSE: 1,
  SEEK: 2,
  VOLUME_SET: 4,
  VOLUME_MUTE: 8,
  PREVIOUS: 16,
  NEXT: 32,
  VOLUME_STEP: 1024,
  SELECT_SOURCE: 2048,
  PLAY: 16384,
  GROUPING: 524288,
} as const;

export type Feature = keyof typeof FEATURES;

/** Whether the player can do this. Without the attribute, e.g. while it's off, it can't. */
export const supports = (
  st: HassEntity | null | undefined,
  ...any: Feature[]
): boolean => {
  const has = Number(st?.attributes.supported_features ?? 0);
  // eslint-disable-next-line no-bitwise -- a bit per feature
  return any.some((feature) => (has & FEATURES[feature]) !== 0);
};

const OFF = ["off", "standby"];

export const isOff = (st: HassEntity | undefined): boolean =>
  !!st && OFF.includes(st.state);

/** What plays or waits: "Radio One". Nothing for a player that only is on. */
export function whatPlays(st: HassEntity | undefined): string {
  if (!st || !["playing", "paused", "buffering"].includes(st.state)) return "";
  const a = st.attributes;
  return a.media_title || a.app_name || a.source || "";
}
