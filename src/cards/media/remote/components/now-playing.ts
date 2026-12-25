/* The row under the device rail: "Television is on" with what plays under it (tap → the
 * player's more-info) and the round power button beside it. Pure view functions over a
 * RemoteHost. */
import { html, nothing, type TemplateResult } from "lit";

import { glyph } from "@/foundation/glyph";
import { t } from "@shared/i18n";
import { entityPosition, fmtTime } from "@shared/time";

import { deviceIcon, isDeviceOn, nowPlaying } from "../device";
import type { RemoteHost } from "../host";

// "S2 · E5 · Series", built only from what the player reports.
function episodeLine(a: Record<string, unknown>): string {
  const parts: string[] = [];
  if (a.media_season != null && a.media_season !== "")
    parts.push(`S${a.media_season}`);
  if (a.media_episode != null && a.media_episode !== "")
    parts.push(`E${a.media_episode}`);
  const series =
    typeof a.media_series_title === "string" ? a.media_series_title : "";
  if (series) parts.push(series);
  return parts.join(" · ");
}

const STATE_WORD: Record<string, string> = {
  playing: "remote.playing",
  paused: "remote.paused",
};

/**
 * The state of the device in words, what plays (when the device has a media player)
 * and the power key (when it has a remote entity). A device without a d-pad shows the
 * large hero, so the title is left out here to avoid saying the same thing twice.
 */
export function renderStatus(
  host: RemoteHost,
  hl: unknown,
  heroShown: boolean,
): TemplateResult {
  const d = host.dev();
  const mp = host.mp();
  const name = d.name || t(hl, "remote.default_name");
  const on = isDeviceOn(host.hass, d);
  const offline = host.unavail();
  const strip = !!mp && !heroShown;
  const np = nowPlaying(mp);
  const art = strip && np.active ? np.art : null;
  // Apps like Netflix report no timeline at all; the row then shows only what it has
  // instead of a frozen 0:00.
  const pos = strip && np.active ? entityPosition(mp) : null;
  const word = mp && STATE_WORD[mp.state] ? t(hl, STATE_WORD[mp.state]) : "";
  const first = offline
    ? name
    : t(hl, on ? "remote.is_on" : "remote.is_off", { name });
  let title = "";
  if (strip && np.active) title = np.title;
  else if (strip && on) title = t(hl, "remote.nothing_playing");
  const sub = strip ? episodeLine(mp.attributes) || np.subtitle : "";
  const times = [
    word,
    sub,
    pos ? `${fmtTime(pos.pos)} / ${fmtTime(pos.dur)}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  // Everything the button shows, in that order, then what a tap does.
  const said = (
    offline ? [first, t(hl, "common.offline")] : [first, title, times]
  )
    .filter(Boolean)
    .join(", ");
  const inner = html`<span
      class="st-sq ${art ? "img" : ""}"
      style=${art ? `background-image:url("${art}")` : nothing}
    >
      ${
        art
          ? nothing
          : html`<fib-icon
              class="h-[24px] w-[24px] [--mdc-icon-size:24px]"
              icon=${deviceIcon(d, host.kindOf(d))}
            ></fib-icon>`
      }
    </span>
    <span class="st-txt">
      <b>${first}</b>
      ${
        offline
          ? html`<span class="st-sub offline">${t(hl, "common.offline")}</span>`
          : html`${
              title
                ? html`<span class="st-sub st-title">${title}</span>`
                : nothing
            }
            ${
              times
                ? html`<span class="st-sub st-time">${times}</span>`
                : nothing
            }
            ${
              pos
                ? html`<span class="st-bar" aria-hidden="true"
                    ><span style="width:${(pos.pos / pos.dur) * 100}%"></span
                  ></span>`
                : nothing
            }`
      }
    </span>`;
  return html`<div class="status">
    ${
      strip
        ? html`<button
            type="button"
            class="st"
            aria-label=${`${said} — ${t(hl, "common.more_info")}`}
            @click=${() => host.openMoreInfo(mp.entity_id)}
          >
            ${inner}
          </button>`
        : html`<div class="st">${inner}</div>`
    }
    ${
      d.entity
        ? html`<button
            type="button"
            class="power ${host.flash === "power" ? "flash" : ""}"
            aria-label=${t(hl, on ? "remote.power_off" : "remote.power_on")}
            aria-pressed=${on ? "true" : "false"}
            @click=${() => host.power()}
          >
            ${glyph("power", 26)}
          </button>`
        : nothing
    }
  </div>`;
}
