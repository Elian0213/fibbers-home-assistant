/* ================================================================== *
 * TOAST — one short confirmation at the bottom of the screen, optionally with an
 * action ("Ongedaan"). A body portal like the bar and the sheet, so it shows
 * above the modal that triggered it. A new toast replaces the current one.
 * ================================================================== */
import { html, nothing, render } from "lit";

import { reflectTheme } from "@shared/theme-host";
import { twSheet } from "@shared/tw";

const SHOW_MS = 5000;

/** What a toast says and, optionally, the one thing it lets you do. */
export interface ToastSpec {
  message: string;
  action?: { label: string; run: () => void };
  /** For the theme (light/dark); the toast follows HA like the cards do. */
  hass?: unknown;
}

let host: HTMLElement | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

function ensureHost(): ShadowRoot {
  if (host?.isConnected) return host.shadowRoot!;
  host = document.createElement("div");
  host.id = "fibbers-toast";
  const shadow = host.attachShadow({ mode: "open" });
  shadow.adoptedStyleSheets = [twSheet as CSSStyleSheet];
  document.body.appendChild(host);
  return shadow;
}

/** Hide the current toast, if any. */
function hideToast(): void {
  clearTimeout(timer);
  if (host?.shadowRoot) render(nothing, host.shadowRoot);
}

/** Show `spec` for five seconds (the action closes it early). */
export function showToast(spec: ToastSpec): void {
  const root = ensureHost();
  reflectTheme(host!, spec.hass);
  clearTimeout(timer);
  const act = spec.action;
  render(
    html`<div
      class="fixed inset-x-0 bottom-[calc(96px+env(safe-area-inset-bottom))] z-[1000] flex justify-center px-4"
    >
      <div
        class="flex min-h-11 max-w-[420px] items-center gap-3 rounded-[14px] border border-line bg-card2 py-1.5 pl-4 pr-1.5 text-[13px] text-ink shadow-[0_8px_28px_rgba(0,0,0,.45)]"
        role="status"
        aria-live="polite"
      >
        <span class="flex-1">${spec.message}</span>
        ${
          act
            ? html`<button
                type="button"
                class="h-11 flex-none rounded-[10px] px-3 font-semibold text-accent hover:bg-hover"
                @click=${() => {
                  hideToast();
                  act.run();
                }}
              >
                ${act.label}
              </button>`
            : nothing
        }
      </div>
    </div>`,
    root,
  );
  timer = setTimeout(hideToast, SHOW_MS);
}
