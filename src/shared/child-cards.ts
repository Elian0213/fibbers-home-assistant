/* ================================================================== *
 * child-cards — nests Lovelace cards inside a Fibbers card or sheet the way
 * Home Assistant's own stack and conditional cards do: each child is wrapped
 * in <hui-card>, which shows error cards, waits for lazy card code
 * (ll-upgrade / ll-rebuild), applies visibility conditions and hands a custom
 * child its hass. Where <hui-card> isn't defined (outside a dashboard) the
 * children come from loadCardHelpers().createCardElement, and the upgrade /
 * rebuild events are handled here instead.
 *
 * Children are created once per config and kept, so a markdown card keeps its
 * template subscription across renders; hass and preview are pushed to them.
 * ================================================================== */
import type { HomeAssistant } from "@/types/home-assistant";

/** One child: a <hui-card> wrapper, or the card element itself. */
export type ChildCard = HTMLElement & {
  hass?: HomeAssistant;
  preview?: boolean;
};

type HuiCard = ChildCard & { config: unknown; load(): void };

interface CardHelpers {
  createCardElement(config: unknown): ChildCard;
}

const loadHelpers = (): Promise<CardHelpers> =>
  (
    window as unknown as { loadCardHelpers: () => Promise<CardHelpers> }
  ).loadCardHelpers();

/** The children of one parent, built from a list of card configs. */
export class ChildCards {
  /** The child elements, in config order. */
  cards: ChildCard[] = [];

  /** Settles when the last `build()` has created its children. */
  ready: Promise<ChildCard[]> = Promise.resolve([]);

  private _hass?: HomeAssistant;

  private _preview = false;

  private _gen = 0;

  /**
   * A parent's children; build them with `build()`.
   * @param onChange — called when `cards` changes after `build()` returned
   *   (created after the helpers loaded, or a child was rebuilt)
   */
  constructor(private readonly onChange: () => void = () => {}) {}

  /** Push hass to every child. */
  set hass(hass: HomeAssistant | undefined) {
    this._hass = hass;
    this.cards.forEach((c) => {
      const el = c;
      el.hass = hass;
    });
  }

  /** Push the editor's preview flag to every child. */
  set preview(preview: boolean) {
    this._preview = preview;
    this.cards.forEach((c) => {
      const el = c;
      el.preview = preview;
    });
  }

  /**
   * Create the children for `configs`, replacing any built before. With
   * <hui-card> this is synchronous, so `cards` can be rendered straight away;
   * otherwise `ready` settles once the card helpers have loaded (and rejects
   * when they can't).
   */
  build(configs: readonly unknown[]): Promise<ChildCard[]> {
    this._gen += 1;
    const gen = this._gen;
    if (customElements.get("hui-card")) {
      this.cards = configs.map((c) => this._wrap(c));
      this.ready = Promise.resolve(this.cards);
    } else {
      this.cards = [];
      this.ready = loadHelpers().then((helpers) => {
        if (gen === this._gen) {
          this.cards = configs.map((c) => this._create(helpers, c));
          this.onChange();
        }
        return this.cards;
      });
    }
    return this.ready;
  }

  private _wrap(config: unknown): ChildCard {
    const el = document.createElement("hui-card") as HuiCard;
    el.hass = this._hass;
    el.preview = this._preview;
    el.config = config;
    el.load();
    return el;
  }

  // What <hui-card> would do for a bare element: set hass again once lazy code
  // upgraded it, and replace it when it has to be created anew. Both events
  // stop here; unhandled, they would make the parent's own <hui-card> rebuild
  // the whole parent card.
  private _create(helpers: CardHelpers, config: unknown): ChildCard {
    const el = helpers.createCardElement(config);
    el.hass = this._hass;
    el.preview = this._preview;
    el.addEventListener(
      "ll-upgrade",
      (ev) => {
        ev.stopPropagation();
        el.hass = this._hass;
      },
      { once: true },
    );
    el.addEventListener(
      "ll-rebuild",
      (ev) => {
        ev.stopPropagation();
        const i = this.cards.indexOf(el);
        if (i < 0) return;
        const fresh = this._create(helpers, config);
        el.replaceWith(fresh);
        this.cards = this.cards.map((c, j) => (j === i ? fresh : c));
        this.onChange();
      },
      { once: true },
    );
    return el;
  }
}
