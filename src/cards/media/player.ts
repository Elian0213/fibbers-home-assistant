/* What a media player plays, with play, next and the volume.
 *
 *   type: custom:fibbers-player
 *   entity: media_player.living_room
 *   stations: input_select.radio_station   # previous and next go through these
 *   group: [media_player.kitchen]          # speakers that can join
 *   favourites: [{ name: Jazz, media_content_id: … }]
 *   compact: true                          # one row, as on the home page
 *
 *   players: [media_player.apple_tv, { entity: …, name: … }]    # a row for each */
import { html, nothing, type TemplateResult } from "lit";

import { formEditor } from "@core/editor";
import { inEditor } from "@core/in-editor";
import { forDomains, registerCard } from "@core/register";
import { button, choice } from "@/foundation/button";
import { glyph } from "@/foundation/glyph";
import { row, type RowOptions, rows } from "@/foundation/row";
import { missing } from "@/foundation/status";
import { type } from "@/foundation/type";
import { cx } from "@/foundation/variants";
import { openCards } from "@/foundation/window-cards";
import { HomeCard } from "@cards/home/home-card";
import { t } from "@shared/i18n";
import "@shared/icon";
import { entityPosition } from "@shared/time";
import { capital, friendlyName, pickEntity } from "@shared/util";
import type {
  HassEntity,
  HomeAssistant,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";

import { isOff, supports, whatPlays } from "./player-state";
import { Volume } from "./volume";

interface Player {
  entity: string;
  name?: string;
}

interface Favourite {
  name?: string;
  media_content_id: string;
  media_content_type?: string;
  icon?: string;
}

interface PlayerConfig extends LovelaceCardConfig, Partial<Player> {
  compact?: boolean;
  /** A select that says what plays; previous and next go through it. */
  stations?: string;
  /** Speakers that can play along. */
  group?: (string | Player)[];
  favourites?: Favourite[];
  /** A row for each of these, instead of one player. */
  players?: (string | Player)[];
}

const players = { entity: { domain: "media_player", multiple: true } };
const SCHEMA = [
  { name: "entity", selector: { entity: { domain: "media_player" } } },
  { name: "name", selector: { text: {} } },
  { name: "compact", selector: { boolean: {} } },
  {
    name: "stations",
    selector: { entity: { domain: ["input_select", "select"] } },
  },
  { name: "group", selector: players },
  {
    name: "favourites",
    selector: {
      object: {
        multiple: true,
        label_field: "name",
        fields: {
          name: { label: "Name", selector: { text: {} } },
          media_content_id: {
            label: "Content id",
            required: true,
            selector: { text: {} },
          },
          media_content_type: { label: "Type", selector: { text: {} } },
          icon: { label: "Icon", selector: { icon: {} } },
        },
      },
    },
  },
  { name: "players", selector: players },
];

const VIDEO = ["tvshow", "movie", "video", "channel", "episode"];
const SCREENS = ["tv", "receiver"];

// How high the sound is in each column, in blocks.
const WAVE = [
  1, 3, 1, 1, 3, 5, 1, 5, 9, 5, 1, 1, 3, 1, 9, 11, 5, 5, 5, 3, 3, 7, 7, 1, 7, 9,
  3, 1, 1, 3, 1, 5, 5, 1, 1,
];
const HIGH = 11;

const wave = html`<svg
  viewBox="0 0 ${WAVE.length * 10 - 1} ${HIGH * 10 - 1}"
  class="block w-full"
  aria-hidden="true"
>
  <path
    fill="currentColor"
    d=${WAVE.flatMap((high, x) =>
      Array.from(
        { length: high },
        (_, i) => `M${x * 10} ${((HIGH - high) / 2 + i) * 10}h8.4v8.4h-8.4z`,
      ),
    ).join("")}
  ></path>
</svg>`;

const asPlayer = (one: string | Player): Player =>
  typeof one === "string" ? { entity: one } : one;

@registerCard(
  "fibbers-player",
  "Fibbers Player",
  "What a player plays, with play, next and the volume; or a row for each player.",
  { docs: "cards-home-player", suggest: forDomains("media_player") },
)
export class FibbersPlayer extends HomeCard<PlayerConfig> {
  private _volume = new Volume(
    this,
    () => this.config.entity,
    undefined,
    () => this.config.name,
  );

  static getStubConfig(
    _hass: HomeAssistant,
    entities: string[],
    others: string[],
  ): PlayerConfig {
    return {
      type: "custom:fibbers-player",
      entity: pickEntity(
        "media_player",
        entities,
        others,
        "media_player.example",
      ),
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  protected problem(config: PlayerConfig): string | undefined {
    const { entity } = config;
    const lists = ["group", "favourites", "players"] as const;
    const wrong = lists.find(
      (key) => config[key] != null && !Array.isArray(config[key]),
    );
    if (wrong) return `${wrong} must be a list`;
    return entity || config.players?.length
      ? undefined
      : "set entity or players";
  }

  setConfig(config: PlayerConfig): void {
    if (this.config) this._volume.bar.settle();
    super.setConfig(config);
  }

  protected watched(): string[] {
    const { entity, stations, group, players: list } = this.config;
    return [
      entity,
      stations,
      ...[...(group ?? []), ...(list ?? [])].map((p) => asPlayer(p).entity),
    ].filter((id): id is string => !!id);
  }

  // When it's refused, the player simply stays as it was.
  private _ask(service: string, data: object, domain = "media_player"): void {
    Promise.resolve(this.hass?.callService(domain, service, { ...data })).catch(
      () => {},
    );
  }

  private _icon({ attributes: a }: HassEntity): string {
    const screen =
      SCREENS.includes(a.device_class ?? "") ||
      VIDEO.includes(a.media_content_type);
    return screen ? "solar:tv-bold-duotone" : "solar:soundwave-bold-duotone";
  }

  // --- a row -------------------------------------------------------------------------

  /** "volume 25%", or how long a film still takes. */
  private _extra(st: HassEntity): string {
    const { hass } = this;
    const place = entityPosition(st);
    const minutes = place && Math.round((place.dur - place.pos) / 60);
    if (minutes && VIDEO.includes(st.attributes.media_content_type))
      return t(hass, "media.left", { count: minutes });
    const level = st.attributes.volume_level;
    return level != null && supports(st, "VOLUME_SET")
      ? t(hass, "media.volume_at", { n: Math.round(level * 100) })
      : "";
  }

  // What plays is the title for the one player of a row; in a list of players it's their name.
  private _row(player: Player, listed: boolean): RowOptions {
    const { hass } = this;
    const { entity } = player;
    const st = hass?.states[entity];
    const name = player.name ?? friendlyName(st, entity);
    if (hass && !st)
      return {
        name,
        icon: "solar:danger-triangle-bold-duotone",
        tone: "text-orange",
        offline: t(hass, "common.missing_entity", {
          entity,
          option: listed ? "players" : "entity",
        }),
      };
    if (!st || st.state === "unavailable")
      return {
        name,
        icon: st ? this._icon(st) : undefined,
        offline: t(hass, "common.offline"),
      };
    const what = whatPlays(st);
    const playing = st.state === "playing";
    const said = (...parts: string[]): string =>
      capital(parts.filter(Boolean).join(", "));
    let title = name;
    let second = said(t(hass, isOff(st) ? "media.off" : "media.idle"));
    if (playing) {
      const extra = this._extra(st);
      if (what && !listed) title = what;
      second =
        what && !listed
          ? said(name, extra)
          : said(what || t(hass, "media.playing"), extra);
    } else if (st.state === "paused")
      second = said(what, t(hass, "media.paused"));
    const plays = supports(st, "PLAY", "PAUSE") && !isOff(st);
    return {
      name: title,
      icon: this._icon(st),
      lit: playing && listed,
      second,
      control: plays
        ? button(
            glyph(playing ? "pause" : "play"),
            () => this._ask("media_play_pause", { entity_id: entity }),
            {
              name: `${name}: ${t(hass, playing ? "media.pause" : "media.play")}`,
              primary: playing && !listed,
              cls: "w-14 flex-none px-0",
            },
          )
        : undefined,
      onOpen: () => this._open(player),
    };
  }

  /** The whole player, in the window. */
  private _open({ entity, name }: Player): void {
    const { hass } = this;
    if (!hass || inEditor(this)) return;
    const { group, favourites, stations } =
      entity === this.config.entity ? this.config : ({} as PlayerConfig);
    openCards({
      heading: name ?? friendlyName(hass.states[entity], entity),
      cards: [
        {
          type: "custom:fibbers-player",
          entity,
          name,
          group,
          favourites,
          stations,
        },
      ],
      hass,
      entity,
    });
  }

  // --- the whole player -------------------------------------------------------------------

  private _step(way: 1 | -1): void {
    const { entity, stations } = this.config;
    if (stations)
      this._ask(
        way > 0 ? "select_next" : "select_previous",
        { entity_id: stations },
        stations.split(".")[0],
      );
    else
      this._ask(way > 0 ? "media_next_track" : "media_previous_track", {
        entity_id: entity,
      });
  }

  private _buttons(st: HassEntity): TemplateResult | typeof nothing {
    const { hass } = this;
    const { entity, stations } = this.config;
    const playing = st.state === "playing";
    const plays = supports(st, "PLAY", "PAUSE");
    const step = (way: 1 | -1): TemplateResult | typeof nothing => {
      if (!stations && !supports(st, way > 0 ? "NEXT" : "PREVIOUS"))
        return nothing;
      let name = way > 0 ? "media.next" : "media.previous";
      if (stations) name += "_station";
      return button(
        glyph(way > 0 ? "next" : "previous"),
        () => this._step(way),
        { name: t(hass, name), cls: "h-16 w-16 min-w-0 px-0" },
      );
    };
    const parts = [
      step(-1),
      plays
        ? button(
            glyph(playing ? "pause" : "play"),
            () => this._ask("media_play_pause", { entity_id: entity }),
            {
              name: t(hass, playing ? "media.pause" : "media.play"),
              primary: true,
              cls: "h-16 w-28 min-w-0 px-0",
            },
          )
        : nothing,
      step(1),
    ];
    return parts.every((part) => part === nothing)
      ? nothing
      : html`<div class="flex justify-center gap-3">${parts}</div>`;
  }

  private _speakers(st: HassEntity): TemplateResult | typeof nothing {
    const { hass } = this;
    const { entity, group } = this.config;
    if (!group?.length || !supports(st, "GROUPING")) return nothing;
    const joined: string[] = st.attributes.group_members ?? [];
    return this._part(
      "media.speakers",
      choice(
        group.map(asPlayer).map(({ entity: id, name }) => ({
          label: name ?? friendlyName(hass?.states[id], id),
          on: joined.includes(id),
          onTap: () =>
            joined.includes(id)
              ? this._ask("unjoin", { entity_id: id })
              : this._ask("join", { entity_id: entity, group_members: [id] }),
        })),
        { label: t(hass, "media.speakers"), grid: "grid-cols-2" },
      ),
    );
  }

  private _favourites(): TemplateResult | typeof nothing {
    const { hass } = this;
    const { entity, favourites } = this.config;
    if (!favourites?.length) return nothing;
    return this._part(
      "media.favourites",
      choice(
        favourites.map((one) => ({
          label: one.name ?? one.media_content_id,
          icon: one.icon,
          onTap: () =>
            this._ask("play_media", {
              entity_id: entity,
              media_content_id: one.media_content_id,
              media_content_type: one.media_content_type ?? "music",
            }),
        })),
        {
          label: t(hass, "media.favourites"),
          grid: "grid-cols-2",
          beside: true,
        },
      ),
    );
  }

  private _part(title: string, content: TemplateResult): TemplateResult {
    return html`<section>
      <h3 class="${type.small} m-0 pb-2 font-semibold text-muted">
        ${t(this.hass, title)}
      </h3>
      ${content}
    </section>`;
  }

  /** The line under the title: who made it and where it plays, or what the player does. */
  private _under(st: HassEntity, name: string, what: string): string {
    const { hass } = this;
    const { media_artist: artist, app_name: app } = st.attributes;
    const by = artist || (app !== what && app);
    if (st.state === "playing")
      return what
        ? [by, name].filter(Boolean).join(", ")
        : capital(t(hass, "media.playing"));
    if (st.state === "paused")
      return capital(
        [what && name, t(hass, "media.paused")].filter(Boolean).join(", "),
      );
    return t(hass, isOff(st) ? "media.off" : "media.idle");
  }

  private _full(st: HassEntity, name: string): TemplateResult {
    const what = whatPlays(st);
    const words = "[overflow-wrap:anywhere]";
    return html`<div class="grid grid-cols-1 gap-3.5 rounded-box bg-card p-4">
      <div class=${st.state === "playing" ? "text-mint" : "text-track"}>
        ${wave}
      </div>
      <div class="text-center">
        <b class="${type.title} ${words} block text-ink" role="status"
          >${what || name}</b
        >
        <span class="${type.small} ${words} block text-muted"
          >${this._under(st, name, what)}</span
        >
      </div>
      ${this._buttons(st)} ${this._volume.row()} ${this._speakers(st)}
      ${this._favourites()}
    </div>`;
  }

  protected content(): TemplateResult {
    const { hass } = this;
    const { entity = "", name, compact, stations, players: list } = this.config;
    if (list?.length)
      return rows(list.map(asPlayer).map((one) => this._row(one, true)));
    const st = hass?.states[entity];
    if (hass && !st) return missing(hass, entity, "entity", name);
    if (compact || !st || st.state === "unavailable")
      return html`<ul class=${cx("rounded-box bg-card px-3")}>
        ${row(this._row({ entity, name }, false))}
      </ul>`;
    const full = this._full(st, name ?? friendlyName(st, entity));
    return stations && !hass?.states[stations]
      ? html`${full}
          <div class="mt-2">${missing(hass, stations, "stations")}</div>`
      : full;
  }
}
