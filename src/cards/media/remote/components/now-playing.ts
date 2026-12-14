/* ================================================================== *
 * fibbers-remote — the now-playing strip under the device rail (artwork, title,
 * episode, "12:40 / 43:45" and a progress bar; tap → the player's more-info) and
 * the power key beside it. Pure view functions over a RemoteHost.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";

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

function renderStrip(host: RemoteHost, hl: unknown): TemplateResult {
  const mp = host.mp()!;
  const np = nowPlaying(mp);
  const a = mp.attributes as Record<string, unknown>;
  // Apps like Netflix report no timeline at all; the strip then shows only what
  // it has instead of a frozen 0:00.
  const pos = np.active ? entityPosition(mp) : null;
  const sub = episodeLine(a) || np.subtitle;
  const title = np.active ? np.title : t(hl, "remote.nothing_playing");
  return html`<button
    type="button"
    class="np"
    aria-label=${`${title} — ${t(hl, "common.more_info")}`}
    @click=${() => host.openMoreInfo(mp.entity_id)}
  >
    <span
      class="np-art ${np.art && np.active ? "img" : ""}"
      style=${
        np.art && np.active ? `background-image:url("${np.art}")` : nothing
      }
    >
      ${
        np.art && np.active
          ? nothing
          : html`<fib-icon
              class="h-5 w-5 [--mdc-icon-size:20px]"
              icon=${deviceIcon(host.dev(), host.kindOf(host.dev()))}
            ></fib-icon>`
      }
    </span>
    <span class="np-txt">
      <b>${title}</b>
      ${sub ? html`<span class="np-sub">${sub}</span>` : nothing}
      ${
        pos
          ? html`<span class="np-time"
              >${fmtTime(pos.pos)} / ${fmtTime(pos.dur)}</span
            >`
          : nothing
      }
    </span>
    ${
      pos
        ? html`<span class="np-bar" aria-hidden="true"
            ><span style="width:${(pos.pos / pos.dur) * 100}%"></span
          ></span>`
        : nothing
    }
  </button>`;
}

/**
 * The strip (when the device has a media player) and the power key (when it has a
 * remote entity). Devices without a d-pad show the large hero instead, so the
 * strip is left out there to avoid saying the same thing twice.
 */
export function renderNowPlaying(
  host: RemoteHost,
  hl: unknown,
  heroShown: boolean,
): TemplateResult | string {
  const d = host.dev();
  const strip = host.mp() && !heroShown;
  if (!strip && !d.entity) return "";
  const on = isDeviceOn(host.hass, d);
  return html`<div class="nprow">
    ${strip ? renderStrip(host, hl) : html`<span class="np-fill"></span>`}
    ${
      d.entity
        ? html`<button
            type="button"
            class="power ${host.flash === "power" ? "flash" : ""}"
            aria-label=${t(hl, on ? "remote.power_off" : "remote.power_on")}
            aria-pressed=${on ? "true" : "false"}
            @click=${() => host.power()}
          >
            <fib-icon
              class="h-6 w-6 [--mdc-icon-size:24px]"
              icon="solar:power-bold-duotone"
            ></fib-icon>
          </button>`
        : nothing
    }
  </div>`;
}
