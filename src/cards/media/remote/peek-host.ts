/* A read-only host for the neighbouring device, to draw the panel that slides in during
 * a page swipe. Its actions and controllers do nothing. Typed against the `RemoteHost`
 * interface and not the element, so there is no import cycle. */
import type { SliderBar } from "@/foundation/slider";
import type { Toggle } from "@/foundation/switch";
import type { HassEntity } from "@/types/home-assistant";

import {
  cmdFor,
  deviceUnavail,
  volumeEntityId,
  volumeDelegated,
} from "./device";
import type { RemoteDevice } from "./config";
import type { RailSwipe } from "./rail-swipe";
import type { TouchpadController } from "./touchpad-controller";
import type { RemoteHost } from "./host";

const noop = (): void => {};

// What the slider reads of its bar: the neighbour's volume, standing still.
const inertVol = (value: number): SliderBar => ({
  value,
  range: { min: 0, max: 100, step: 1 },
  key: noop,
  pointer: { down: noop, move: noop, up: noop, cancel: noop, lost: noop },
});

// A TouchpadController-shaped stub. Crucially its `attach` is a no-op ref: reusing the
// REAL touchpad here would let the neighbour's surface hijack the live controller's
// cached nodes (its rAF painter writes straight to them).
const INERT_TOUCHPAD = {
  attach: noop,
  down: noop,
  move: noop,
  up: noop,
  cancel: noop,
  lost: noop,
} as unknown as TouchpadController;

const INERT_SWIPE = { start: noop, end: noop, cancel: noop };

// A RailSwipe-shaped stub — the switcher renders outside the deck (never against
// this proxy), but the host contract carries it, so satisfy it inertly.
const INERT_RAIL = {
  attach: noop,
  down: noop,
  move: noop,
  up: noop,
  cancel: noop,
  lost: noop,
} as unknown as RailSwipe;

const INERT_SCRUB = {
  step: noop,
  stepThrottled: noop,
  down: noop,
  move: noop,
  up: noop,
  active: () => false,
};

/**
 * A read-only `RemoteHost` for the neighbour device at `index`: reads resolve that
 * device, everything else is inert.
 * @param real — the live host (source of `devices`, `hass`, `kindOf`)
 * @param index — the neighbour device index to render
 */
export function makePeekHost(real: RemoteHost, index: number): RemoteHost {
  const dev = (): RemoteDevice => real.devices[index] || {};
  const state = (id: string | undefined): HassEntity | null =>
    id && real.hass ? real.hass.states[id] : null;

  return {
    get hass() {
      return real.hass;
    },
    get devices() {
      return real.devices;
    },
    sel: index,
    flash: null,
    srcOpen: false,
    get vol() {
      const level = state(volumeEntityId(dev()))?.attributes.volume_level;
      return inertVol(level != null ? Math.round(Number(level) * 100) : 0);
    },
    touchpad: INERT_TOUCHPAD,
    swipe: INERT_SWIPE,
    scrub: INERT_SCRUB,
    rail: INERT_RAIL,

    // reads — resolve the neighbour device
    dev,
    mp: () => state(dev().media_player),
    volMp: () => state(volumeEntityId(dev())),
    volDelegated: () => volumeDelegated(dev()),
    kindOf: (d) => real.kindOf(d),
    cmd: (key) => cmdFor(dev(), real.kindOf(dev()), key),
    unavail: () => deviceUnavail(real.hass, dev()),

    // actions — inert (the neighbour is a preview, never interactive mid-slide)
    send: () => Promise.resolve(),
    power: noop,
    openMoreInfo: noop,
    mpDo: noop,
    volDo: noop,
    select: noop,
    hold: noop,
    release: noop,
    toggleSrc: noop,

    // controls panel — not rendered inside the deck, inert for completeness
    ctlSlider: () => undefined,
    ctlSwitch: () => ({ on: false, busy: false, name: "" }) as Toggle,
    ctlDo: noop,
    ctlOpen: () => false,
    ctlToggle: noop,
  };
}
