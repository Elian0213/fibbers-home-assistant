/* `media_player`: now-playing with a drift-corrected seek bar, transport, volume, source
 * chips, optional speaker `group:` (join/unjoin) and `favourites:` (play_media).
 * `compact: true` is one row: what plays, where, and a button to play or pause. */
import { entityPosition, fmtTime, type Position } from "@shared/time";
import { LitElement, html, css, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { forDomains, registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { chip, chipRow } from "@/foundation/chip";
import { line, tile } from "@/foundation/row";
import { glyph } from "@/foundation/glyph";
import { SlideBar, type SliderBar, slider } from "@/foundation/slider";
import { missing } from "@/foundation/states";
import { type } from "@/foundation/type";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import {
  sliderDrag,
  SliderHold,
  stepFromKey,
  type SliderDragHandlers,
} from "@shared/gestures";
import {
  pctFromX,
  pickEntity,
  cssUrl,
  debounce,
  friendlyName,
  type Debounced,
} from "@shared/util";
import { cx } from "@/foundation/variants";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";
import { sourceChips } from "./source-chips";
import type { ChipItem } from "./source-chips";

const VIDEO_TYPES = ["tvshow", "movie", "video", "channel", "episode"];
const VIDEO_APPS =
  /netflix|youtube|plex|kodi|disney|hbo|prime|twitch|jellyfin/i;

const OFF_STATES = ["off", "standby"];

/** The first letter as a capital, for a text that starts a line. */
const capital = (text: string): string =>
  text.charAt(0).toLocaleUpperCase() + text.slice(1);

// "on" (a TV powered on but playing nothing) and "unknown" (integration reload,
// pre-first-poll) both mean "nothing to show" — not "playing".
const IDLE_STATES = ["off", "idle", "standby", "unavailable", "unknown", "on"];

// MediaPlayerEntityFeature bits (HA core) — only render a control the player
// actually advertises, so a CEC TV with no volume doesn't show a dead slider.
const MF = {
  PAUSE: 1,
  SEEK: 2,
  VOLUME_SET: 4,
  PREV: 16,
  NEXT: 32,
  SELECT_SOURCE: 2048,
  PLAY: 16384,
  GROUPING: 524288,
};

// In half a column three of them only fit at 44 px.
const SIZES = {
  row: "h-[48px] w-[48px]",
  side: "h-[56px] w-[56px] @max-[240px]:h-[44px] @max-[240px]:w-[44px]",
  play: "h-[68px] w-[68px] @max-[240px]:h-[44px] @max-[240px]:w-[44px]",
} as const;

/** A member of a speaker `group:` list — an entity id, or `{ entity, name? }`. */
interface GroupMember {
  entity: string;
  name?: string;
}

/** A `favourites:` entry — a play_media target with an optional tile look. */
interface Favourite {
  name?: string;
  media_content_id: string;
  media_content_type?: string;
  thumbnail?: string;
  icon?: string;
}

interface MediaConfig extends LovelaceCardConfig {
  entity: string;
  name?: string;
  compact?: boolean;
  sources?: "auto" | (string | ChipItem)[];
  group?: (string | GroupMember)[];
  favourites?: Favourite[];
}

// ha-form schema for the visual editor. Unlisted keys (sources, group,
// favourites) pass through untouched — a YAML config round-trips.
const EDITOR_SCHEMA = [
  {
    name: "entity",
    selector: { entity: { domain: "media_player" } },
    required: true,
  },
  { name: "name", selector: { text: {} } },
  { name: "compact", selector: { boolean: {} } },
];

/**
 * fibbers-media — a media_player card: drift-corrected seek bar, transport, volume,
 * source chips, optional speaker `group:` (join/unjoin) and `favourites:`
 * (play_media). `compact: true` renders the tight now-playing row.
 */
@registerCard(
  "fibbers-media",
  "Fibbers Media",
  "Media player — now-playing, transport, volume, sources.",
  {
    docs: "cards-devices-media-media",
    suggest: forDomains("media_player"),
  },
)
export class FibbersMedia extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: MediaConfig;

  @state() private _seeking = false;

  @state() private _dragSeek = 0;

  @state() private _srcOpen = false;

  private _volume = new SlideBar(this, {
    current: () => Math.round((this._st()?.attributes.volume_level ?? 0) * 100),
    commit: (pct) => this._svc("volume_set", { volume_level: pct / 100 }),
    keyStep: 5,
  });

  private _seekHold?: SliderHold;

  private _seekInput!: Debounced<[number]>;

  private _seekDrag!: SliderDragHandlers;

  private _tick: ReturnType<typeof setInterval> | null = null;

  private _seekAt: string | null = null;

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
        container-type: inline-size;
      }
    `,
  ];

  /** HA calls this to seed a fresh card — pick a real media_player so the default isn't empty. */
  static getStubConfig(
    _hass: HomeAssistant,
    entities: string[],
    entitiesFallback: string[],
  ): MediaConfig {
    return {
      type: "custom:fibbers-media",
      entity: pickEntity(
        "media_player",
        entities,
        entitiesFallback,
        "media_player.example",
      ),
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** Validate + store the config; throws on a bad entity/sources/group so the editor surfaces it. */
  setConfig(config: MediaConfig): void {
    if (!config || !config.entity) {
      throw new Error("fibbers-media: `entity` (a media_player.*) is required");
    }
    if (
      config.sources != null &&
      config.sources !== "auto" &&
      !Array.isArray(config.sources)
    ) {
      throw new Error('fibbers-media: `sources` must be "auto" or a list');
    }
    if (config.group != null && !Array.isArray(config.group)) {
      throw new Error("fibbers-media: `group` must be a list of media_players");
    }
    if (config.favourites != null && !Array.isArray(config.favourites)) {
      throw new Error("fibbers-media: `favourites` must be a list");
    }
    if (this.config) this._volume.settle();
    this.config = config;
    this._seeking = false;
    this._dragSeek = 0;
    this._srcOpen = false;
    // Once: a hold can't be taken off the card again, and every callback reads `this`.
    if (this._seekHold) {
      this._seekHold.clear();
      this._seekInput.cancel();
      return;
    }
    this._seekHold = new SliderHold(this, { tolerance: 2, timeout: 5000 });
    // Its own wiring, not a SlideBar: a player shouldn't jump along with the finger.
    this._seekInput = debounce((v: number) => this._seek(v), 150);
    this._seekDrag = sliderDrag({
      read: (e) => this._seekFromX(e),
      frame: (v, dragging) => {
        this._seeking = dragging;
        if (v != null) this._dragSeek = v;
      },
      live: (v) => this._seekInput(v),
      end: (v) => {
        if (v == null) {
          this._seekInput.cancel();
          return;
        }
        this._seekInput(v);
        this._seekInput.flush();
      },
    });
  }

  /**
   * Drive the 1s seek tick and clear stale seek/hold state — hass only pushes a
   * new media_position occasionally, so a live elapsed bar needs its own clock.
   */
  updated(): void {
    if (!this.config) return;
    const p = this._pos();
    if (this._playing() && p && p.dur) this._startTick();
    else this._stopTick();
    // The seek bar is gone (playback stopped / no duration) but a drag was still
    // in progress — clear it so a stale _seeking doesn't wedge the next render.
    if (this._seeking && !(p && p.dur)) this._seeking = false;
    // Clear the post-seek hold as soon as the player reports a fresh position
    // (its updated-at moved), instead of waiting on the tolerance/timeout — seek
    // targets drift with playback and may never match within tolerance.
    const st = this._st();
    const upd = (st && st.attributes.media_position_updated_at) || null;
    if (this._seekAt != null && upd !== this._seekAt) {
      this._seekAt = null;
      this._seekHold?.clear();
    }
  }

  private _startTick(): void {
    if (this._tick) return;
    this._tick = setInterval(() => this.requestUpdate(), 1000);
  }

  private _stopTick(): void {
    if (this._tick) {
      clearInterval(this._tick);
      this._tick = null;
    }
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._stopTick();
    this._seekInput.cancel();
  }

  private _st(): HassEntity | undefined {
    return this.hass && this.hass.states[this.config.entity];
  }

  private _playing(): boolean {
    const st = this._st();
    return !!st && st.state === "playing";
  }

  // Does the player advertise this MediaPlayerEntityFeature bit? A missing
  // supported_features (integration reload / off) reads as 0 → nothing offered.
  private _supports(bit: number): boolean {
    const st = this._st();
    const f = (st && st.attributes.supported_features) || 0;
    // eslint-disable-next-line no-bitwise -- feature-bit test against a bitmask
    return (f & bit) === bit;
  }

  private _idle(): boolean {
    const st = this._st();
    return !st || IDLE_STATES.includes(st.state);
  }

  // Current playback position with drift correction: media_position is a snapshot
  // taken at media_position_updated_at, so while playing we add the elapsed wall
  // time rather than letting the bar sit still between state pushes.
  private _pos(): Position | null {
    return entityPosition(this._st());
  }

  // Fallback tile icon (when there's no artwork): video for TV apps/content, else
  // sound — so a TV playing Netflix doesn't show the icon of music.
  private _contentIcon(): string {
    const a = this._st()?.attributes ?? {};
    if (
      VIDEO_TYPES.includes(a.media_content_type) ||
      VIDEO_APPS.test(a.app_name || "")
    )
      return "solar:tv-bold-duotone";
    return "solar:soundwave-bold-duotone";
  }

  // The full source list: explicit `sources`, or `auto` from source_list.
  private _allSources(): ChipItem[] {
    const cfg = this.config;
    if (!cfg.sources) return [];
    const a = this._st()?.attributes ?? {};
    return cfg.sources === "auto"
      ? ((a.source_list || []) as string[]).map((s) => ({ name: s, source: s }))
      : cfg.sources.map((s) =>
          typeof s === "string" ? { name: s, source: s } : s,
        );
  }

  private _svc(
    service: string,
    data?: Record<string, unknown>,
  ): Promise<unknown> {
    if (!this.hass) return Promise.resolve();
    return Promise.resolve(
      this.hass.callService("media_player", service, {
        entity_id: this.config.entity,
        ...data,
      }),
    );
  }

  // Hold the committed value on screen until the player reports it (no snap-back);
  // a failed call clears the hold instead of freezing on the optimistic value.
  private _seek(seconds: number): void {
    this._seekHold!.hold(seconds);
    // Remember the position timestamp at seek time; the hold clears once the
    // player pushes a newer one (see updated()).
    const st = this._st();
    this._seekAt = (st && st.attributes.media_position_updated_at) || null;
    this._svc("media_seek", { seek_position: Math.round(seconds) }).catch(() =>
      this._seekHold!.clear(),
    );
  }

  // Fire-and-forget media_player call — swallow the rejection so a call HA refuses
  // (an ungated control the player can't actually run) isn't an unhandled rejection.
  private _do(service: string, data?: Record<string, unknown>): void {
    this._svc(service, data).catch(() => {});
  }

  private _join(entityId: string): void {
    if (!this.hass) return;
    this.hass
      .callService("media_player", "join", {
        entity_id: this.config.entity,
        group_members: [entityId],
      })
      .catch(() => {});
  }

  private _unjoin(entityId: string): void {
    if (!this.hass) return;
    this.hass
      .callService("media_player", "unjoin", { entity_id: entityId })
      .catch(() => {});
  }

  private _seekFromX(e: PointerEvent): number {
    const dur = (this._pos() || {}).dur || 0;
    return (pctFromX(e.clientX, e.currentTarget as Element) / 100) * dur;
  }

  private _transportBtn(
    shape: "play" | "pause" | "previous" | "next",
    service: string,
    opts: { size?: keyof typeof SIZES; filled?: boolean } = {},
  ): TemplateResult {
    const LABELS: Record<string, string> = {
      media_previous_track: "Previous track",
      media_play_pause: "Play / pause",
      media_next_track: "Next track",
    };
    return html`<button
      type="button"
      aria-label=${LABELS[service] || service}
      class=${cx(
        "flex flex-none cursor-pointer items-center justify-center rounded-full transition-transform hover:brightness-110 active:scale-90",
        SIZES[opts.size || "side"],
        opts.filled ? "bg-accent text-bg" : "bg-card2 text-ink",
      )}
      @click=${() => this._do(service)}
    >
      ${glyph(shape, opts.size === "play" ? 26 : 22)}
    </button>`;
  }

  private _renderSeekBar(hl: unknown): TemplateResult | string {
    const p = this._pos();
    if (!p || !p.dur) return "";
    const pos = this._seekHold!.value(p.pos, {
      dragging: this._seeking,
      dragValue: this._dragSeek,
      gone: this._idle(),
    });
    const left = html`<span>-${fmtTime(p.dur - pos)}</span>`;
    // Many players say where they are but can't seek: then it's only a bar to look at.
    if (!this._supports(MF.SEEK)) {
      return html`<div>
        <div class="h-1.5 w-full rounded-[3px] bg-track">
          <div
            class="h-full rounded-[3px] bg-accent"
            style="width:${(pos / p.dur) * 100}%"
          ></div>
        </div>
        <div
          class="${type.small} mt-1 flex justify-between tabular-nums text-ink2"
        >
          <span>${fmtTime(pos)}</span>${left}
        </div>
      </div>`;
    }
    return html`<div>
      ${slider({
        bar: this._seekBar(Math.round(pos), Math.round(p.dur)),
        label: t(hl, "media.seek"),
        text: fmtTime(pos),
      })}
      <div class="${type.small} mt-1 text-right tabular-nums text-ink2">
        ${left}
      </div>
    </div>`;
  }

  // What the slider reads of a SlideBar, around the seek wiring.
  private _seekBar(value: number, max: number): SliderBar {
    return {
      value,
      range: { min: 0, max, step: 1 },
      pointer: this._seekDrag,
      key: (e: KeyboardEvent) => {
        const next = stepFromKey(e.key, { value, min: 0, max, step: 10 });
        if (next == null) return;
        e.preventDefault();
        if (next === value) return;
        // Held at once, so a held key keeps stepping while the call waits.
        this._seekHold!.hold(next);
        this._seekInput(next);
      },
    };
  }

  // Artwork thumbnail — the entity_picture as a cover, else a content-type icon.
  private _renderArt(compact: boolean): TemplateResult {
    const a = this._st()?.attributes ?? {};
    const art = a.entity_picture; // media_image_url is a Python property, never a state attr
    return html`<div
      class=${cx(
        "flex flex-none items-center justify-center overflow-hidden bg-cover bg-center @max-[240px]:hidden",
        compact
          ? "h-[44px] w-[44px] rounded-[14px] bg-card2 text-ink2"
          : "h-[88px] w-[88px] rounded-[16px] bg-bluebg text-blueink",
      )}
      style=${art ? `background-image:${cssUrl(art)}` : ""}
    >
      ${
        art
          ? ""
          : html`<fib-icon
              class=${
                compact
                  ? "h-[24px] w-[24px] [--mdc-icon-size:24px]"
                  : "h-[40px] w-[40px] [--mdc-icon-size:40px]"
              }
              icon=${this._contentIcon()}
            ></fib-icon>`
      }
    </div>`;
  }

  // What plays is the title while it plays; otherwise the name, with what it does under it.
  private _compactTexts(st: HassEntity): { title: string; second: string } {
    const hl = this.hass;
    const a = st.attributes;
    const name = this.config.name || friendlyName(st, this.config.entity);
    const what = this._idle()
      ? ""
      : a.media_title || a.app_name || a.source || "";
    const said = (...parts: string[]): string =>
      capital(parts.filter(Boolean).join(", "));
    if (st.state === "playing") {
      const volume =
        this._supports(MF.VOLUME_SET) && a.volume_level != null
          ? t(hl, "media.volume_at", { n: Math.round(a.volume_level * 100) })
          : "";
      return what
        ? { title: what, second: said(name, volume) }
        : { title: name, second: said(volume || t(hl, "media.playing")) };
    }
    if (st.state === "paused")
      return { title: name, second: said(what, t(hl, "media.paused")) };
    return {
      title: name,
      second: t(hl, OFF_STATES.includes(st.state) ? "media.off" : "media.idle"),
    };
  }

  // The `compact: true` row: art, two lines, and one button to play or pause.
  private _renderCompact(st: HassEntity): TemplateResult {
    const { title, second } = this._compactTexts(st);
    const playing = this._playing();
    return tile(
      html`<div class="flex min-h-[68px] items-center gap-3 py-2">
        ${this._renderArt(true)}
        <div class="min-w-0 flex-1">
          <div
            class="${type.name} text-ink hyphens-auto [overflow-wrap:anywhere]"
          >
            ${title}
          </div>
          ${this._renderArtist(second)}
        </div>
        ${
          this._supports(MF.PLAY) || this._supports(MF.PAUSE)
            ? this._transportBtn(
                playing ? "pause" : "play",
                "media_play_pause",
                { size: "row", filled: playing },
              )
            : ""
        }
      </div>`,
    );
  }

  private _renderArtist(artist: unknown): TemplateResult | string {
    if (!artist) return "";
    return html`<div class="${type.small} text-ink2 [overflow-wrap:anywhere]">
      ${artist}
    </div>`;
  }

  private _renderNowPlaying(title: unknown, artist: unknown): TemplateResult {
    const { name } = this.config;
    return html`<div class="flex items-center gap-4">
      ${this._renderArt(false)}
      <div class="min-w-0 flex-1">
        ${name ? this._renderArtist(name) : ""}
        <h2 class="${type.title} m-0 text-ink [overflow-wrap:anywhere]">
          ${title}
        </h2>
        ${this._renderArtist(artist)}
      </div>
    </div>`;
  }

  private _renderTransport(): TemplateResult | string {
    const canPlay = this._supports(MF.PLAY) || this._supports(MF.PAUSE);
    const canPrev = this._supports(MF.PREV);
    const canNext = this._supports(MF.NEXT);
    if (!canPrev && !canPlay && !canNext) return "";
    const playIcon = this._playing() ? "pause" : "play";
    return html`<div
      class="flex items-center justify-center gap-[20px] @max-[240px]:gap-0.5"
    >
      ${canPrev ? this._transportBtn("previous", "media_previous_track") : ""}
      ${
        canPlay
          ? this._transportBtn(playIcon, "media_play_pause", {
              size: "play",
              filled: true,
            })
          : ""
      }
      ${canNext ? this._transportBtn("next", "media_next_track") : ""}
    </div>`;
  }

  private _renderVolume(
    hl: unknown,
    a: Record<string, any>,
  ): TemplateResult | string {
    // A player can advertise VOLUME_SET yet never report a level (CEC, androidtv
    // volume-only, Chromecast before it connects) — the slider would sit at 0% and
    // re-snap there after every hold. Gate on the actual level, not just the bit.
    const canVol = this._supports(MF.VOLUME_SET) && a.volume_level != null;
    if (!canVol) return "";
    return html`<div class="flex items-center gap-3">
      <span class="flex w-[28px] flex-none text-ink2 @max-[240px]:hidden"
        ><fib-icon
          class="h-[24px] w-[24px] [--mdc-icon-size:24px]"
          icon="solar:volume-loud-bold-duotone"
        ></fib-icon
      ></span>
      <div class="min-w-0 flex-1">
        ${slider({ bar: this._volume, label: t(hl, "media.volume") })}
      </div>
    </div>`;
  }

  private _renderSources(
    hl: unknown,
    a: Record<string, any>,
  ): TemplateResult | string {
    // Gate on SELECT_SOURCE: a player that lists sources it can't switch to
    // shouldn't render chips whose calls HA rejects.
    const all = this._allSources();
    if (!all.length || !this._supports(MF.SELECT_SOURCE)) return "";
    const collapsed = all.length > 8 ? all.slice(0, 8) : null;
    return sourceChips({
      hl,
      all,
      collapsed,
      active: a.source,
      open: this._srcOpen,
      onToggle: () => {
        this._srcOpen = !this._srcOpen;
      },
      onSelect: (s) =>
        this._do("select_source", { source: s.source || s.name }),
    });
  }

  /** Draw the card — the compact now-playing row, or the full art/seek/transport/volume/sources stack. */
  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    const hl = this.hass;
    const st = this._st();
    if (!st) return missing(hl, cfg.entity, "entity", cfg.name);
    if (st.state === "unavailable")
      return tile(
        line({
          name: cfg.name || friendlyName(st, cfg.entity),
          icon: this._contentIcon(),
          offline: t(hl, "common.offline"),
        }),
      );
    if (cfg.compact) return this._renderCompact(st);
    const a = st.attributes;
    const idle = this._idle();
    const title = idle
      ? t(hl, "media.idle")
      : a.media_title || a.app_name || a.source || cfg.name || a.friendly_name;
    const artist = idle ? "" : a.media_artist || a.app_name || "";
    return tile(
      html`${this._renderNowPlaying(title, artist)} ${this._renderSeekBar(hl)}
      ${this._renderTransport()} ${this._renderVolume(hl, a)}
      ${this._renderSources(hl, a)} ${this._renderGroup(a)}
      ${this._renderFavourites()}`,
      { cls: "grid gap-[18px] pb-4 pt-4" },
    );
  }

  private _renderGroup(a: Record<string, any>): TemplateResult | string {
    const cfg = this.config;
    // Gate on GROUPING — a `group:` list on a player that can't join does nothing.
    if (
      !Array.isArray(cfg.group) ||
      !cfg.group.length ||
      !this._supports(MF.GROUPING)
    )
      return "";
    const hl = this.hass;
    const members = a.group_members || [];
    return html`<div>
      <h3 class="${type.name} mb-2 text-ink">${t(hl, "media.speakers")}</h3>
      ${chipRow(
        cfg.group.map((g) => {
          const gid = typeof g === "string" ? g : g.entity;
          const joined = members.includes(gid);
          return chip({
            label:
              (typeof g === "object" && g.name) ||
              friendlyName(hl?.states[gid], gid),
            icon: "solar:speaker-bold-duotone",
            on: joined,
            onTap: () => (joined ? this._unjoin(gid) : this._join(gid)),
          });
        }),
      )}
    </div>`;
  }

  private _renderFavourites(): TemplateResult | string {
    const favs = this.config.favourites;
    if (!Array.isArray(favs) || !favs.length) return "";
    return html`<div
      class="grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-2"
    >
      ${favs.map(
        (f) =>
          html`<button
            type="button"
            aria-label=${f.name || f.media_content_id}
            class="${type.small} flex cursor-pointer flex-col items-center gap-1 text-ink2"
            @click=${() =>
              this._do("play_media", {
                media_content_id: f.media_content_id,
                media_content_type: f.media_content_type || "music",
              })}
          >
            <div
              class="flex h-[56px] w-[56px] items-center justify-center overflow-hidden rounded-[14px]
                   bg-card2 bg-cover bg-center"
              style=${f.thumbnail ? `background-image:${cssUrl(f.thumbnail)}` : ""}
            >
              ${
                f.thumbnail
                  ? ""
                  : html`<fib-icon
                      class="h-[24px] w-[24px] text-ink2 [--mdc-icon-size:24px]"
                      icon=${f.icon || "solar:play-bold-duotone"}
                    ></fib-icon>`
              }
            </div>
            <span
              class="w-full text-center hyphens-auto [overflow-wrap:anywhere]"
              >${f.name || ""}</span
            >
          </button>`,
      )}
    </div>`;
  }

  /** Masonry height hint — art + transport + volume ≈ 3 rows. */
  getCardSize(): number {
    return 3;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
