/* The big surface of the remote: a touch pad, arrows around OK, or only "Turn on". */
import { css, html, type TemplateResult } from "lit";
import { ref } from "lit/directives/ref.js";

import { button } from "@/foundation/button";
import { glyph } from "@/foundation/glyph";
import { type } from "@/foundation/type";
import { t } from "@shared/i18n";

import type { TouchpadController } from "./touchpad-controller";

// `.tp-…` is what the controller of the touch pad moves and fades while a finger is on it.
export const padStyles = css`
  .pad {
    position: relative;
    height: 430px;
    overflow: hidden;
    border-radius: 3px;
    background: conic-gradient(
        from 270deg at 3px 3px,
        var(--color-line) 90deg,
        transparent 0
      )
      0 0 / 12px 12px var(--color-card);
  }
  @container (min-width: 440px) {
    .pad {
      height: 486px;
    }
  }
  .touch {
    position: absolute;
    inset: 0;
    cursor: pointer;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
  }
  .touch:focus-visible,
  .way:focus-visible {
    outline: 2px solid var(--color-mint);
    outline-offset: -2px;
  }
  .tp-edge,
  .tp-dot,
  .tp-scrub {
    position: absolute;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.2s;
  }
  .tp-edge {
    --dots: conic-gradient(
        from 270deg at 4px 4px,
        var(--color-mint) 90deg,
        transparent 0
      )
      0 0 / 12px 12px;
    background: var(--dots);
  }
  .tp-edge.up {
    inset: 0 0 60%;
    mask: linear-gradient(#000, transparent);
  }
  .tp-edge.down {
    inset: 60% 0 0;
    mask: linear-gradient(transparent, #000);
  }
  .tp-edge.left {
    inset: 0 60% 0 0;
    mask: linear-gradient(90deg, #000, transparent);
  }
  .tp-edge.right {
    inset: 0 0 0 60%;
    mask: linear-gradient(90deg, transparent, #000);
  }
  .tp-dot {
    top: -54px;
    left: -54px;
    width: 108px;
    height: 108px;
    background: conic-gradient(
        from 270deg at 4px 4px,
        var(--color-mint) 90deg,
        transparent 0
      )
      0 0 / 12px 12px;
    mask: radial-gradient(closest-side, #000, transparent);
    will-change: transform;
  }
  .tp-dot::after {
    content: "";
    position: absolute;
    inset: 36px;
    border-radius: 3px;
    background: var(--color-mint);
  }
  .tp-scrub {
    inset: auto 12px 12px;
    padding: 12px;
    border-radius: 3px;
    background: var(--color-bg);
  }
  .tp-scrub.on {
    opacity: 1;
  }
  .tp-scrub.on ~ .hint {
    display: none;
  }
  .tp-bar {
    height: 10px;
    margin-top: 8px;
    background: var(--color-track);
  }
  .tp-fill {
    width: 0;
    height: 100%;
    background: var(--color-mint);
  }
  .way {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    color: var(--color-ink);
    background: none;
    border: 0;
    touch-action: manipulation;
  }
  .way:active {
    color: var(--color-mint);
  }
  .way.up,
  .way.down {
    left: 25%;
    width: 50%;
    height: calc(50% - 86px);
  }
  .way.up {
    top: 0;
  }
  .way.down {
    bottom: 0;
  }
  .way.left,
  .way.right {
    top: 25%;
    width: calc(50% - 82px);
    height: 50%;
  }
  .way.left {
    left: 0;
  }
  .way.right {
    right: 0;
  }
  @media (prefers-reduced-motion: reduce) {
    .tp-dot {
      display: none;
    }
    .tp-edge,
    .tp-scrub {
      transition: none;
    }
  }
`;

const WAYS = ["up", "right", "down", "left"] as const;

/**
 * Swipe, tap and seek. The keys do the same, see keys.ts. The controller looks its parts up before
 * lit fills anything in, so their classes are fixed.
 */
export const touchPad = (
  hl: unknown,
  pad: TouchpadController,
): TemplateResult =>
  html`<div
    class="touch"
    role="application"
    tabindex="0"
    data-fib-gesture="own"
    aria-label=${t(hl, "remote.pad")}
    ${ref(pad.attach)}
    @pointerdown=${pad.down}
    @pointermove=${pad.move}
    @pointerup=${pad.up}
    @pointercancel=${pad.cancel}
    @lostpointercapture=${pad.lost}
  >
    <div class="tp-edge up"></div>
    <div class="tp-edge right"></div>
    <div class="tp-edge down"></div>
    <div class="tp-edge left"></div>
    <div class="tp-dot"></div>
    <div class="tp-scrub" aria-hidden="true">
      <div class="flex items-baseline justify-between gap-3">
        <b class="tp-time text-title font-bold tabular-nums text-ink"></b>
        <span class="tp-moved text-small tabular-nums text-muted"></span>
      </div>
      <div class="tp-bar"><div class="tp-fill"></div></div>
    </div>
    <span
      class="hint ${type.small} absolute inset-x-3 bottom-4 text-center text-muted"
      aria-hidden="true"
      >${t(hl, "remote.hint")}</span
    >
  </div>`;

/** Arrows around OK, as far as the device has them. */
export const arrows = (
  hl: unknown,
  has: (key: string) => boolean,
  send: (key: string) => void,
): TemplateResult =>
  html`<div role="group" aria-label=${t(hl, "remote.arrows")}>
    ${WAYS.filter(has).map(
      (way) =>
        html`<button
          type="button"
          class="way ${way}"
          aria-label=${t(hl, `remote.${way}`)}
          @click=${() => send(way)}
        >
          ${glyph(way, 28)}
        </button>`,
    )}
    ${
      has("ok")
        ? html`<button
            type="button"
            class="absolute top-1/2 left-1/2 flex size-[116px] -translate-1/2 cursor-pointer items-center justify-center rounded-box border-2 border-mint bg-bg text-[22px] font-bold text-ink active:bg-mintbg"
            @click=${() => send("ok")}
          >
            OK
          </button>`
        : ""
    }
  </div>`;

/** Off: the one thing it can do. */
export const wake = (hl: unknown, power: () => void): TemplateResult =>
  html`<div class="flex h-full items-center justify-center">
    ${button(html`${glyph("power")} ${t(hl, "remote.power_on")}`, power, {
      primary: true,
      cls: "h-16 min-w-[180px]",
    })}
  </div>`;
