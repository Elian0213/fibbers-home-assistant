/* HH:MM helpers for input_datetime states ("09:00:00"): parse, shift across midnight,
 * and step hours/minutes independently. Anything that isn't a time ("unavailable",
 * "unknown") yields "" so cards render a dash, not garbage. Also the media playback
 * clock: live position and m:ss formatting. */
import type { HassEntity } from "@/types/home-assistant";
import { langOf, t } from "./i18n";
import { clamp } from "./util";

/**
 * A real HH:MM (zero-padded) from an input_datetime state ("09:00:00") — else ""
 * so "unavailable"/"unknown" renders as a dash, not garbage. Accepts a 1- or
 * 2-digit hour.
 */
export const hhmm = (s: string | null | undefined): string => {
  const m = typeof s === "string" && s.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return "";
  return `${m[1].padStart(2, "0")}:${m[2]}`;
};

/** Minutes since midnight from an HH:MM, or null. */
const toMinutes = (s: string | null | undefined): number | null => {
  const hm = hhmm(s);
  if (!hm) return null;
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + m;
};

/** HH:MM from minutes-since-midnight, wrapping across the day. */
const fromMinutes = (mins: number): string => {
  const total = ((Math.round(mins) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

/**
 * Add `mins` (may be negative) to an HH:MM, wrapping across midnight — used for
 * "→ end" fade windows and the ± time stepper. "" when the input isn't a time.
 */
export const addMinutes = (
  s: string | null | undefined,
  mins: number,
): string => {
  const base = toMinutes(s);
  return base == null ? "" : fromMinutes(base + mins);
};

/**
 * Step an HH:MM by whole hours and/or minutes, each field wrapping independently
 * (23:00 +1h → 00:00; 09:59 +1m → 09:00) so the ± buttons never roll one field
 * into the other. "" when the input isn't a time.
 */
export const stepTime = (
  s: string | null | undefined,
  dHours: number,
  dMinutes: number,
): string => {
  const base = toMinutes(s);
  if (base == null) return "";
  let h = Math.floor(base / 60);
  let m = base % 60;
  h = (((h + dHours) % 24) + 24) % 24;
  m = (((m + dMinutes) % 60) + 60) % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

/**
 * Localised short weekday ("ma", "Tue"), trailing "." stripped; "" on a bad date.
 * @param d — a Date or anything Date.parse reads
 * @param lang — BCP-47 language tag
 */
export const weekdayShort = (d: Date | string, lang: string): string => {
  const date = typeof d === "string" ? new Date(Date.parse(d)) : d;
  if (Number.isNaN(date.getTime())) return "";
  return date
    .toLocaleDateString(lang || "en", { weekday: "short" })
    .replace(".", "");
};

// Chrome puts a narrow or a hard space before AM and PM.
const plainSpaces = (text: string): string =>
  text.replace(/[\u202f\u00a0]/g, " ");

/** The clock of the user's Home Assistant profile; without a choice there the language decides. */
function clockOf(hl: unknown, minutes = true): Intl.DateTimeFormat {
  const lang = langOf(hl);
  const chosen = (hl as { locale?: { time_format?: string } } | null)?.locale
    ?.time_format;
  const twelve =
    chosen === "12" ||
    (chosen !== "24" &&
      !!new Intl.DateTimeFormat(lang, { hour: "numeric" }).resolvedOptions()
        .hour12);
  return new Intl.DateTimeFormat(lang, {
    hour: twelve ? "numeric" : "2-digit",
    ...(minutes || !twelve ? { minute: "2-digit" } : {}),
    hourCycle: twelve ? "h12" : "h23",
  });
}

/**
 * The time of day on the clock of the profile: "2:00 PM" or "14:00". "" on a bad date.
 * @param hl — hass, or a language tag
 * @param when — a Date, epoch ms, or anything Date.parse reads
 * @param short — a whole hour on a 12-hour clock as "2 PM", for a narrow column
 */
export const timeOfDay = (
  hl: unknown,
  when: Date | number | string,
  { short = false }: { short?: boolean } = {},
): string => {
  const date = new Date(typeof when === "string" ? Date.parse(when) : when);
  if (Number.isNaN(date.getTime())) return "";
  return plainSpaces(clockOf(hl, !short || date.getMinutes() > 0).format(date));
};

// Any day will do: only its time is shown.
const onSomeDay = (time: string): string => `2000-01-01T${time}`;

/** The time of a helper ("07:30:00") on the clock of the profile; "" when it isn't a time. */
export const clockTime = (hl: unknown, s: string | null | undefined): string =>
  timeOfDay(hl, onSomeDay(hhmm(s)));

/** The same in parts; `half` is AM or PM in the reader's language, "" on a 24-hour clock. */
export function clockParts(
  hl: unknown,
  s: string | null | undefined,
): { hour: string; minute: string; half: string } | null {
  const date = new Date(onSomeDay(hhmm(s)));
  if (Number.isNaN(date.getTime())) return null;
  const parts = clockOf(hl).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes): string =>
    plainSpaces(parts.find((p) => p.type === type)?.value ?? "");
  return {
    hour: part("hour"),
    minute: part("minute"),
    half: part("dayPeriod"),
  };
}

/** A live playback position + duration, or null when the media isn't seekable. */
export interface Position {
  pos: number;
  dur: number;
}

/**
 * The live position of playing media: `media_position` plus the wall-clock elapsed
 * since `media_position_updated_at` while playing (HA only samples on state change),
 * clamped to the duration. Returns null when position/duration are unusable.
 */
export function livePosition(
  pos: number,
  updatedAt: number,
  playing: boolean,
  now: number,
  dur: number,
): Position | null {
  if (!Number.isFinite(pos) || !Number.isFinite(dur) || dur <= 0) return null;
  let p = pos;
  if (playing && Number.isFinite(updatedAt)) p = pos + (now - updatedAt) / 1000;
  return { pos: clamp(p, 0, dur), dur };
}

/** Format seconds as `m:ss`, or `h:mm:ss` past an hour, for the scrub overlay. */
export function fmtTime(s: number): string {
  const sec = Math.max(0, Math.floor(s));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const ss = sec % 60;
  const pad = (n: number): string => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(ss)}` : `${m}:${pad(ss)}`;
}

/** Live position of a media_player entity, or null when it reports no usable timeline. */
export function entityPosition(
  st: HassEntity | undefined,
  now = Date.now(),
): Position | null {
  if (!st) return null;
  const a = st.attributes;
  const at = a.media_position_updated_at
    ? Date.parse(a.media_position_updated_at)
    : NaN;
  return livePosition(
    Number(a.media_position),
    at,
    st.state === "playing",
    now,
    Number(a.media_duration),
  );
}

/** Localised "N minutes/hours/days ago" for an epoch-ms timestamp; "just now" under a minute. */
export function agoText(
  time: number,
  hl: Parameters<typeof t>[0],
  now = Date.now(),
): string {
  if (now - time < 6e4) return t(hl, "common.just_now");
  const mins = Math.round((now - time) / 6e4);
  if (mins < 60) return t(hl, "common.minutes_ago", { n: mins });
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return t(hl, "common.hours_ago", { n: hrs });
  return t(hl, "common.days_ago", { count: Math.round(hrs / 24) });
}
