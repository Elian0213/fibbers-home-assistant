/* The volume row (slider-or-scrub · mute) and the channel stepper. Pure
 * view functions over a RemoteHost. */
import { html, nothing, type TemplateResult } from "lit";

import { slider } from "@/foundation/slider";
import { t } from "@shared/i18n";
import type { HassEntity } from "@/types/home-assistant";

import { mpSupports } from "../device";
import { GONE_STATES, MF_VOLUME_MUTE, MF_VOLUME_STEP } from "../const";
import type { RemoteHost } from "../host";

// The scrub strip for a device with no `volume_level`. The two ends are real
// buttons (volume down / up): tap steps once, press-and-hold repeats via the shared
// `hold`, and keyboard activation (Enter/Space) is native — so a held key can't
// outrun the throttle. The middle groove is a decorative, aria-hidden drag surface
// driven by the `scrub` bundle. No absolute position is ever shown: the device
// reports none.
function volScrub(host: RemoteHost, hl: unknown): TemplateResult {
  const s = host.scrub;
  // Each end button: pointer press repeats via `hold`; a keyboard Enter/Space
  // arrives as a detail-0 click and steps once (throttled).
  const edge = (dir: number, label: string, icon: string) =>
    html`<button
      type="button"
      class="edge"
      aria-label=${label}
      @pointerdown=${() => host.hold(() => s.step(dir))}
      @pointerup=${() => host.release()}
      @pointercancel=${() => host.release()}
      @pointerleave=${() => host.release()}
      @lostpointercapture=${() => host.release()}
      @click=${(e: MouseEvent) => e.detail === 0 && s.stepThrottled(dir)}
    >
      <fib-icon icon=${icon}></fib-icon>
    </button>`;
  return html`<div
    class="scrub ${s.active() ? "dragging" : ""}"
    role="group"
    aria-label=${t(hl, "remote.volume")}
  >
    ${edge(-1, t(hl, "remote.volume_down"), "solar:volume-small-bold-duotone")}
    <div
      class="groove"
      aria-hidden="true"
      data-fib-gesture="own"
      @pointerdown=${s.down}
      @pointermove=${s.move}
      @pointerup=${s.up}
      @pointercancel=${s.up}
      @lostpointercapture=${s.up}
    >
      <span class="grip"></span>
    </div>
    ${edge(1, t(hl, "remote.volume_up"), "solar:volume-loud-bold-duotone")}
  </div>`;
}

function volMid(
  host: RemoteHost,
  mp: HassEntity | null,
  hasSlider: boolean | null,
  hl: unknown,
): TemplateResult {
  if (hasSlider && mp) {
    if (GONE_STATES.includes(mp.state))
      return mp.state === "off"
        ? html`<span class="gone">${t(hl, "remote.off")}</span>`
        : html`<span class="gone offline">${t(hl, "common.offline")}</span>`;
    const label = t(hl, "remote.volume");
    const pct = Math.round(host.vol.value);
    return html`<div class="vol">
      ${slider({ bar: host.vol, label, text: `${label} ${pct}%` })}
    </div>`;
  }
  // No level to position a thumb at → a slider-shaped scrub strip instead of a
  // cramped stepper: drag to change, tap a side to step, hold to repeat.
  return volScrub(host, hl);
}

// One row shape whether or not the device reports a level, so nothing jumps when a
// TV sleeps: slider-or-stepper · mute key. Gated on `volume_level`
// (not the VOLUME_SET bit — a player can advertise it and never report a level).
// The whole row reads `host.volMp()`, so `volume_entity` transparently redirects it
// to another player without the transport/now-playing following.
/** The volume row: (slider or scrub strip) · mute. */
export function renderVolRow(
  host: RemoteHost,
  hl: unknown,
): TemplateResult | string {
  const mp = host.volMp();
  const delegated = host.volDelegated();
  const hasSlider = mp && mp.attributes.volume_level != null;
  // A delegated volume is always the player's; the device's own remote keys are
  // deliberately not consulted (see index.ts scrub.step).
  const remoteVol = !delegated && !!host.cmd("volume_up");
  const mpStep = mpSupports(mp, MF_VOLUME_STEP);
  // `delegated && mp` keeps the row mounted when the delegate is asleep: HA drops
  // `supported_features` and `volume_level` on an `unavailable` entity, so without
  // this the row would vanish and re-appear as the TV sleeps and wakes.
  if (!hasSlider && !remoteVol && !mpStep && !(delegated && mp)) return "";
  const muted = mp && mp.attributes.is_volume_muted;
  let canMute: boolean;
  if (hasSlider) canMute = mpSupports(mp, MF_VOLUME_MUTE);
  else if (remoteVol) canMute = !!host.cmd("volume_mute");
  else canMute = mpSupports(mp, MF_VOLUME_MUTE);
  const muteClick = remoteVol
    ? () => host.send("volume_mute")
    : () => host.volDo("volume_mute", { is_volume_muted: !muted });
  const mute = canMute
    ? html`<button
        type="button"
        class="key ${muted ? "on" : ""}"
        aria-label=${t(hl, "remote.mute")}
        aria-pressed=${muted ? "true" : "false"}
        @click=${muteClick}
      >
        <fib-icon icon="solar:volume-cross-bold-duotone"></fib-icon>
      </button>`
    : "";
  // Delegation must be visible: name the player driving the sound in the row's
  // aria-label and on a line of its own under it.
  const viaName = mp ? mp.attributes.friendly_name || mp.entity_id : "";
  const via = delegated
    ? html`<span class="via" title=${mp ? mp.entity_id : ""}>${viaName}</span>`
    : "";
  return html`<div
    class="row"
    role=${delegated ? "group" : nothing}
    aria-label=${delegated ? t(hl, "remote.volume_via", { name: viaName }) : nothing}
  >
    ${volMid(host, mp, hasSlider, hl)}${mute}${via}
  </div>`;
}

const stroke = (d: string): TemplateResult =>
  html`<svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.4"
    stroke-linecap="round"
    aria-hidden="true"
  >
    <path d=${d} />
  </svg>`;

/** The channel bar (− Channel +); nothing when the device has no channel commands. */
export function renderChannelRow(host: RemoteHost): TemplateResult | string {
  if (!host.cmd("channel_up")) return "";
  const step = (key: string, label: string, d: string): TemplateResult =>
    html`<button
      type="button"
      aria-label=${label}
      @pointerdown=${() => host.hold(() => host.send(key))}
      @pointerup=${() => host.release()}
      @pointercancel=${() => host.release()}
      @pointerleave=${() => host.release()}
      @lostpointercapture=${() => host.release()}
      @click=${(e: MouseEvent) => e.detail === 0 && host.send(key)}
    >
      ${stroke(d)}
    </button>`;
  return html`<div class="steps">
    ${step("channel_down", t(host.hass, "remote.channel_down"), "M6 12h12")}
    <span class="lab">${t(host.hass, "remote.channel")}</span>
    ${step("channel_up", t(host.hass, "remote.channel_up"), "M12 6v12M6 12h12")}
  </div>`;
}
