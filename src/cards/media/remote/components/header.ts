/* The device switcher (segmented tablist). A pure view function over a RemoteHost. */
import { html, type TemplateResult } from "lit";
import { ref } from "lit/directives/ref.js";

import { t } from "@shared/i18n";

import type { RemoteHost } from "../host";

// Roving focus for the switcher tablist; Left/Right/Home/End, activate on move.
function switcherKey(host: RemoteHost, e: KeyboardEvent): void {
  const delta: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };
  const tabs = [
    ...(e.currentTarget as Element).querySelectorAll('[role="tab"]'),
  ];
  const cur = e.composedPath().find((el) => tabs.includes(el as Element));
  const idx = tabs.indexOf(cur as Element);
  if (idx < 0) return;
  let next: number;
  if (e.key in delta) next = (idx + delta[e.key] + tabs.length) % tabs.length;
  else if (e.key === "Home") next = 0;
  else if (e.key === "End") next = tabs.length - 1;
  else return;
  e.preventDefault();
  (tabs[next] as HTMLElement).focus();
  host.select(next);
}

/** The segmented device tablist; renders nothing for a single-device card. */
export function renderSwitcher(
  host: RemoteHost,
  hl: unknown,
): TemplateResult | string {
  if (host.devices.length <= 1) return "";
  // The rind span is the drag pill (RailSwipe positions it imperatively); first
  // child so the tabs paint over it. Pointer handlers are the slide-to-switch
  // gesture — taps fall through to each tab's own @click.
  return html`<div
    class="rail"
    role="tablist"
    aria-label=${t(hl, "remote.devices")}
    ${ref(host.rail.attach)}
    @keydown=${(e: KeyboardEvent) => switcherKey(host, e)}
    @pointerdown=${host.rail.down}
    @pointermove=${host.rail.move}
    @pointerup=${host.rail.up}
    @pointercancel=${host.rail.cancel}
    @lostpointercapture=${host.rail.lost}
  >
    <span class="rind" aria-hidden="true"></span>
    ${host.devices.map((d, i) => {
      const sel = i === host.sel;
      return html`<button
        type="button"
        role="tab"
        id="fibtab-${i}"
        aria-selected=${sel ? "true" : "false"}
        aria-controls="fibpanel"
        tabindex=${sel ? 0 : -1}
        @click=${() => host.select(i)}
      >
        <span class="nm">${d.name || `#${i + 1}`}</span>
      </button>`;
    })}
  </div>`;
}
