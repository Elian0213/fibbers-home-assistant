/* A native touch on the Apple TV surface, streamed over the websocket of Fibbers
 * Bridge. Guarded end to end, so without the bridge the card falls back to the
 * seek-scrub or does nothing. */
import type { HomeAssistant } from "@/types/home-assistant";

import type { RemoteDevice } from "./config";
import { resolveTouchpadOptions } from "./touchpad-math";

// The Apple TV device_id backing the device's media_player, from the entity
// registry (`hass.entities` — not in the custom-card-helpers type; cast to reach it).
function touchDeviceId(
  hass: HomeAssistant | undefined,
  d: RemoteDevice,
): string | undefined {
  const mp = d.media_player;
  if (!mp || !hass) return undefined;
  const reg = (
    hass as unknown as {
      entities?: Record<string, { device_id?: string } | undefined>;
    }
  ).entities;
  return reg?.[mp]?.device_id;
}

/** True when the bridge can stream a native touch for this device: the touchpad option
 *  is on, the socket + ws command exist, and the media_player resolves to a device_id. */
export function nativeTouchReady(
  hass: HomeAssistant | undefined,
  d: RemoteDevice,
): boolean {
  if (!hass) return false;
  if (!resolveTouchpadOptions(d.touchpad).native_touch) return false;
  const hasCmd = !!hass.services?.fibbers_bridge?.atv_touch;
  const hasSocket = typeof hass.connection?.sendMessagePromise === "function";
  return hasCmd && hasSocket && !!touchDeviceId(hass, d);
}

/** Send one touch phase (0–1000 coords). Undefined when there is no device to send to;
 *  the caller handles a rejection. */
export function nativeTouch(
  hass: HomeAssistant | undefined,
  d: RemoteDevice,
  mode: "press" | "hold" | "release",
  x: number,
  y: number,
): Promise<unknown> | undefined {
  const deviceId = touchDeviceId(hass, d);
  if (!deviceId || !hass) return undefined;
  return hass.connection.sendMessagePromise({
    type: "fibbers_bridge/atv_touch",
    device_id: deviceId,
    x,
    y,
    mode,
  });
}
