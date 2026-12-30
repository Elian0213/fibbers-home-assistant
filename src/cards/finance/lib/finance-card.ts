/* The base of the finance cards: hass and config wiring, config validation, the size on
 * the sections grid, the card surface, and the loading, empty and error states around
 * the card's own content. A card re-renders when its own sensors change, when a bank
 * syncs or when its store data arrives — not on every state change in the house.
 *
 * A subclass declares its grid size (the states take its height) and its sensors, and
 * renders its content through `withSensor` / `withQuery`, which show the right state
 * until the data is there. */
import {
  LitElement,
  css,
  html,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { property, state } from "lit/decorators.js";

import { updateWindow } from "@/foundation/window";
import { hassChanged } from "@shared/hass-gate";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import type { HassEntity, HomeAssistant } from "@/types/home-assistant";
import { status } from "@/foundation/status";
import { cx } from "@/foundation/variants";
import "@shared/icon";

import { isUnauthorized, type BankCommand, type BankResult } from "../bank-api";
import type { AccountRef } from "./bank-sensors";
import { GRID_OPTIONS, sensorProblem, type GridSize } from "./grid";
import { syncChanged, type BridgeQuery } from "./store";

/** Config keys every finance card accepts. */
export interface FinanceCardConfig {
  type: string;
  /** The household sensor the card reads; each card has a default. */
  entity?: string;
}

// In the window, also when it's in a card there.
const inWindow = (el: Element): boolean => {
  const root = el.getRootNode();
  return (
    root instanceof ShadowRoot &&
    (root.host.localName === "fibbers-window" || inWindow(root.host))
  );
};

/** Base class: a subclass implements `content()` and its static card API. */
export abstract class FinanceCard<
  C extends FinanceCardConfig = FinanceCardConfig,
> extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;

  @state() protected config!: C;

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
        height: 100%;
        container-type: inline-size;
      }
    `,
  ];

  /** The height it usually takes, in sections-grid rows. */
  protected abstract readonly grid: GridSize;

  /** The sensor read when the config names none; empty for a card without one. */
  protected readonly defaultEntity: string = "";

  /**
   * How the content is laid out on the card's surface. Not `layout`: Home
   * Assistant sets that on every card.
   */
  protected readonly surfaceClass: string =
    "grid grid-cols-1 content-start gap-3.5";

  /** Without a surface around the content. */
  protected plain(): boolean {
    return false;
  }

  /**
   * Whether the card waits while it isn't shown: it draws and asks nothing.
   * For a card that a view has once for phones and once for desktops, as Home
   * Assistant makes the cards of a hidden section too.
   */
  protected readonly waits: boolean = false;

  private _waiting = false;

  private _inWindow = false;

  private _appears = new ResizeObserver(() => {
    if (this._waiting && this._isShown) this.requestUpdate();
  });

  private get _isShown(): boolean {
    return this.getClientRects().length > 0;
  }

  connectedCallback(): void {
    super.connectedCallback();
    this._inWindow = inWindow(this);
    if (this.waits) this._appears.observe(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._appears.disconnect();
  }

  /** The card's content, once the shell is drawn. */
  protected abstract content(): TemplateResult;

  /** Throws when the config can't work; the card editor shows the message. */
  setConfig(config: C): void {
    if (!config || typeof config !== "object")
      throw new Error("fibbers finance: config required");
    const problem = this.configProblem(config);
    if (problem) throw new Error(`${config.type}: ${problem}`);
    this.config = config;
  }

  protected configProblem(config: C): string | null {
    return sensorProblem(config.entity);
  }

  /** The sensor this card reads. */
  protected entityId(): string {
    return this.config?.entity || this.defaultEntity;
  }

  /** Every entity whose change must re-render the card. */
  protected watched(): string[] {
    const id = this.entityId();
    return id ? [id] : [];
  }

  /** Re-render for the card's own sensors, a bank sync or its data. */
  protected shouldUpdate(changed: PropertyValues): boolean {
    // A page without the menu bar has only its cards to keep the window up to date, also with
    // states the card itself doesn't draw.
    if (changed.has("hass") && this.hass && !this._inWindow)
      updateWindow(this.hass);
    const waited = this._waiting;
    this._waiting = this.waits && !this._isShown;
    if (this._waiting) return false;
    return (
      waited ||
      hassChanged(changed, this.hass, this.watched()) ||
      syncChanged(changed.get("hass") as HomeAssistant | undefined, this.hass)
    );
  }

  getGridOptions(): typeof GRID_OPTIONS {
    return GRID_OPTIONS;
  }

  getCardSize(): number {
    return this.grid.rows ?? 2;
  }

  // ---- states -------------------------------------------------------------

  /** Grey blocks while the data loads. */
  protected loading(): TemplateResult {
    return status(this.hass, { kind: "loading", within: true });
  }

  /** Nothing to show, in words. */
  protected empty(text: string): TemplateResult {
    return status(this.hass, { kind: "empty", title: text, within: true });
  }

  /** An error with a retry button. */
  protected error(message: string, retry: () => void): TemplateResult {
    return status(this.hass, {
      kind: "error",
      title: message,
      action: { run: retry },
      within: true,
    });
  }

  /**
   * The card's sensor, or the state to show instead: loading while hass
   * starts, an error when the sensor is missing or unavailable.
   */
  protected withSensor(
    fill: (st: HassEntity) => TemplateResult,
  ): TemplateResult {
    const hl = this.hass;
    const id = this.entityId();
    const st = hl?.states[id];
    if (!hl || st?.state === "unknown") return this.loading();
    const recheck = (): void => this.requestUpdate();
    if (!st)
      return this.error(t(hl, "money.state.missing", { entity: id }), recheck);
    if (st.state === "unavailable")
      return this.error(t(hl, "common.not_available"), recheck);
    return fill(st);
  }

  /**
   * The bank accounts, or the state to show instead: words when there are
   * none, an error naming a sensor that isn't there, and loading until the
   * bridge's first bank read after Home Assistant started.
   */
  protected withAccounts(
    accounts: AccountRef[],
    fill: () => TemplateResult,
  ): TemplateResult {
    const hl = this.hass;
    if (!hl) return this.loading();
    if (!accounts.length) return this.empty(t(hl, "money.accounts.none"));
    const gone = accounts.find((a) => !hl.states[a.entity]);
    if (gone)
      return this.error(
        t(hl, "money.state.missing", { entity: gone.entity }),
        () => this.requestUpdate(),
      );
    if (accounts.every((a) => hl.states[a.entity].state === "unknown"))
      return this.loading();
    return fill();
  }

  /**
   * A query's result, or the state to show instead: loading until the first
   * answer, an error (with retry) when the bridge or the call failed, and
   * words alone when only an admin may ask.
   */
  protected withQuery<Q extends BankCommand>(
    q: BridgeQuery<Q>,
    fill: (value: BankResult<Q>) => TemplateResult,
  ): TemplateResult {
    const hl = this.hass;
    if (hl && !q.available)
      return this.error(t(hl, "money.state.no_bridge"), () =>
        this.requestUpdate(),
      );
    if (q.value) return fill(q.value);
    // Trying again won't help a user who is not an admin; say so instead.
    if (q.error && isUnauthorized(q.error))
      return this.empty(t(hl, "money.state.admin_only"));
    if (q.error) return this.error(q.error.message, () => q.refresh());
    return this.loading();
  }

  render(): TemplateResult {
    if (!this.config) return html``;
    if (this.plain()) return html`<div class="h-full">${this.content()}</div>`;
    return html`<div
      class="${cx(
        "h-full rounded-box border border-card bg-card p-4 text-ink @[400px]:p-6",
        this.surfaceClass,
      )}"
    >
      ${this.content()}
    </div>`;
  }
}
