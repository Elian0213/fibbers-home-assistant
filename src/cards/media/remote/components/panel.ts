/* The side panel: source chips (media_player.select_source) and the optional `controls:`
 * list (select/light/number/toggle/button/scene). Pure view functions over a RemoteHost. */
import { html, nothing, type TemplateResult } from "lit";

import { line } from "@/foundation/row";
import { slider } from "@/foundation/slider";
import { onOff } from "@/foundation/switch";
import { t } from "@shared/i18n";
import { isUnavail, fmtNum } from "@shared/util";
import type { HassEntity } from "@/types/home-assistant";

import { mpSupports, allSources, favSources } from "../device";
import { sourceChips } from "../../source-chips";
import { ctlBounds } from "../ctl-math";
import { controlKind, type RemoteControl } from "../config";
import { MF_SELECT_SOURCE } from "../const";
import type { RemoteHost } from "../host";
import type { ChipItem } from "../../source-chips";

const SOURCE_TILES = 9; // 10 with the "Alle N" tile

function sourceTile(
  item: ChipItem,
  active: boolean,
  onClick: () => void,
): TemplateResult {
  let face: TemplateResult;
  if (item.picture)
    face = html`<span
      class="src-face img"
      aria-hidden="true"
      style=${`background-image:url("${item.picture}")`}
    ></span>`;
  else if (item.icon)
    face = html`<span class="src-face" aria-hidden="true"
      ><fib-icon
        class="h-[24px] w-[24px] [--mdc-icon-size:24px]"
        icon=${item.icon}
      ></fib-icon
    ></span>`;
  else
    face = html`<span class="src-face letter" aria-hidden="true"
      >${(item.name || "?").trim().charAt(0).toUpperCase()}</span
    >`;
  return html`<button
    type="button"
    class="src ${active ? "on" : ""}"
    aria-pressed=${active ? "true" : "false"}
    title=${item.name}
    @click=${onClick}
  >
    ${face}<span class="src-nm">${item.name}</span>
  </button>`;
}

// Source tiles — gated on SELECT_SOURCE so a player that lists sources it can't
// actually switch doesn't render dead controls. Collapsed: the favourites (or the
// first nine) plus an "Alle N" tile that opens the rest.
/** The source tile grid; nothing unless the player advertises SELECT_SOURCE with sources. */
export function renderSources(
  host: RemoteHost,
  hl: unknown,
): TemplateResult | string {
  const mp = host.mp();
  if (!mp || !mpSupports(mp, MF_SELECT_SOURCE)) return "";
  const all = allSources(host.dev(), mp);
  if (!all.length) return "";
  const current = mp.attributes.source;
  const short = (favSources(host.dev().favourites, all) || all).slice(
    0,
    SOURCE_TILES,
  );
  const open = host.srcOpen;
  const shown = open ? all : short;
  const more = all.length > short.length;
  return html`<div
    class="srcgrid"
    role="group"
    aria-label=${t(hl, "remote.sources")}
  >
    ${shown.map((s) =>
      sourceTile(s, (s.source || s.name) === current, () =>
        host.mpDo("select_source", { source: s.source || s.name }),
      ),
    )}
    ${
      more
        ? html`<button
            type="button"
            class="src"
            aria-expanded=${open ? "true" : "false"}
            @click=${() => host.toggleSrc()}
          >
            <span class="src-face letter" aria-hidden="true"
              ><fib-icon
                class="h-[24px] w-[24px] [--mdc-icon-size:24px]"
                icon=${
                  open
                    ? "solar:alt-arrow-up-bold-duotone"
                    : "solar:widget-bold-duotone"
                }
              ></fib-icon
            ></span>
            <span class="src-nm"
              >${
                open
                  ? t(hl, "remote.fewer")
                  : t(hl, "common.show_all", { n: all.length })
              }</span
            >
          </button>`
        : nothing
    }
  </div>`;
}

// A select/input_select as a chip row (picture-style presets etc.), collapsing to
// the first few when there are many.
function ctlSelect(
  host: RemoteHost,
  hl: unknown,
  item: RemoteControl,
  st: HassEntity,
  name: string,
): TemplateResult | typeof nothing {
  const options = (st.attributes && st.attributes.options) || [];
  if (!options.length) return nothing;
  const all = options.map((o: string) => ({ name: o, source: o }));
  const open = host.ctlOpen(item.entity);
  const dom = item.entity.split(".")[0];
  return html`<div class="ctl">
    <h3>${name}</h3>
    ${sourceChips({
      hl,
      all,
      collapsed: all.length > 8 ? all.slice(0, 6) : null,
      active: st.state,
      open,
      onToggle: () => host.ctlToggle(item.entity),
      onSelect: (s) =>
        host.ctlDo(dom, "select_option", {
          entity_id: item.entity,
          option: s.source || s.name,
        }),
    })}
  </div>`;
}

// A light (brightness) or a number.
function ctlSlider(
  host: RemoteHost,
  { entity }: RemoteControl,
  name: string,
): TemplateResult | typeof nothing {
  const bar = host.ctlSlider(entity);
  if (!bar) return nothing;
  const whole = Number.isInteger(ctlBounds(host.hass, entity).step);
  return html`<div class="ctl">
    <h3>${name}</h3>
    ${slider({
      bar,
      label: name,
      text: entity.startsWith("light.")
        ? undefined
        : fmtNum(host.hass, bar.value, whole ? 0 : 1),
    })}
  </div>`;
}

// A button/scene as a single press key.
function ctlButton(
  host: RemoteHost,
  type: string,
  item: RemoteControl,
  name: string,
): TemplateResult {
  const dom = item.entity.split(".")[0];
  const service = type === "scene" ? "turn_on" : "press";
  return line({
    name,
    control: html`<button
      type="button"
      class="key"
      aria-label=${name}
      @click=${() => host.ctlDo(dom, service, { entity_id: item.entity })}
    >
      <fib-icon icon=${item.icon || "solar:play-bold-duotone"}></fib-icon>
    </button>`,
  });
}

function control(
  host: RemoteHost,
  hl: unknown,
  item: RemoteControl,
): TemplateResult | typeof nothing {
  const st = host.hass && host.hass.states[item.entity];
  if (!st) return nothing;
  const type = controlKind(item);
  const name =
    item.name || (st.attributes && st.attributes.friendly_name) || item.entity;
  const slides = type === "light" || type === "number";
  // A button that was never pressed is "unknown", and works.
  if (st.state === "unavailable" || (slides && isUnavail(st)))
    return line({ name, offline: t(hl, "common.offline") });
  switch (type) {
    case "select":
      return ctlSelect(host, hl, item, st, name);
    case "light":
    case "number":
      return ctlSlider(host, item, name);
    case "toggle":
      return line({
        name,
        control: onOff(host.ctlSwitch(item.entity, name)),
      });
    case "button":
    case "scene":
      return ctlButton(host, type, item, name);
    default:
      return nothing;
  }
}

// The generic controls panel: render each configured control by kind. Skips
// controls whose entity isn't loaded, so a stale entity id leaves no dead row.
/** The optional `controls:` panel; nothing when no controls resolve to a live entity. */
export function renderControls(
  host: RemoteHost,
  hl: unknown,
): TemplateResult | string {
  const list = host.dev().controls;
  if (!Array.isArray(list) || !list.length) return "";
  const rows = list
    .map((item) => control(host, hl, item))
    .filter((r) => r !== nothing);
  if (!rows.length) return "";
  return html`<div class="controls">${rows}</div>`;
}
