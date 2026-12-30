import type { HassEntity, HomeAssistant } from "@/types/home-assistant";

import { agoText } from "./time";
import { fmtState } from "./util";

/** The state in words. Of motion that is over: when it was. */
export function stateWords(hass: HomeAssistant, st: HassEntity): string {
  const at = Date.parse(st.last_changed);
  const over =
    st.state === "off" &&
    ["motion", "occupancy"].includes(st.attributes.device_class ?? "");
  return over && !Number.isNaN(at) ? agoText(at, hass) : fmtState(hass, st);
}
