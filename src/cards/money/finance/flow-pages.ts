/* ================================================================== *
 * flow-pages — the rows of `money_flow`, a page at a time. Another flow,
 * period or search starts at the first page; a bank sync or a changed
 * category reads as many rows again as were shown.
 * ================================================================== */
import type { ReactiveController, ReactiveControllerHost } from "lit";

import type { HomeAssistant } from "@/types/home-assistant";

import {
  bankCall,
  hasBankApi,
  type FlowItem,
  type MoneyFlowRequest,
  type MoneyFlowResult,
} from "../bank-api";
import { cacheKey, onInvalidated, syncSignature } from "./store";

type Host = ReactiveControllerHost & { hass?: HomeAssistant };
type Asked = Pick<MoneyFlowRequest, "flow" | "period" | "search">;

/** The most rows the bridge gives at once. */
const MOST = 500;

/** Loads `money_flow` for a card or a window. */
export class FlowPages implements ReactiveController {
  /** The last answer; its totals and first day hold for every flow. */
  value?: Pick<MoneyFlowResult, "since" | "totals">;

  /** The rows so far, or null until the first page of what is asked is there. */
  rows: FlowItem[] | null = null;

  more = false;

  loading = false;

  error?: Error;

  private _key = "";

  private _sig = "";

  // A category changed; read again at the next update, once the host is shown.
  private _stale = false;

  // Only the answer to the last question counts.
  private _turn = 0;

  private _stop?: () => void;

  constructor(
    private host: Host,
    private asked: () => Asked | null,
    private first: number,
    private next = 25,
  ) {
    host.addController(this);
  }

  /** A changed category changes the rows. */
  hostConnected(): void {
    this._stop = onInvalidated(() => {
      this._stale = true;
      this.host.requestUpdate();
    });
  }

  /** Nothing counts any more once the host is gone. */
  hostDisconnected(): void {
    this._stop?.();
    this._turn += 1;
    this._key = "";
  }

  /** Ask when what is asked changed, or a bank synced. */
  hostUpdate(): void {
    const { hass } = this.host;
    const asked = this.asked();
    if (!hass || !asked || !hasBankApi(hass)) return;
    const key = cacheKey("money_flow", asked);
    const sig = syncSignature(hass);
    if (key !== this._key) {
      this._key = key;
      this._sig = sig;
      this._stale = false;
      this.rows = null;
      this._load(this.first);
    } else if (sig !== this._sig || this._stale) {
      this._sig = sig;
      this._stale = false;
      this._load(this._shown);
    }
  }

  private get _shown(): number {
    return Math.min(MOST, Math.max(this.first, this.rows?.length ?? 0));
  }

  /** The next page. */
  loadMore(): void {
    const last = this.rows?.at(-1);
    if (last && this.more && !this.loading) this._load(this.next, last.id);
  }

  /** After an error. */
  retry(): void {
    this._load(this.first);
  }

  private async _load(limit: number, before?: string): Promise<void> {
    const { hass } = this.host;
    const asked = this.asked();
    if (!hass || !asked) return;
    this._turn += 1;
    const turn = this._turn;
    this.loading = true;
    this.error = undefined;
    try {
      const page = await bankCall(hass, "money_flow", {
        ...asked,
        limit,
        ...(before ? { before } : {}),
      });
      if (turn !== this._turn) return;
      this.value = page;
      this.rows = [...(before ? (this.rows ?? []) : []), ...page.transactions];
      this.more = page.has_more;
    } catch (e) {
      if (turn !== this._turn) return;
      // A row that is gone can't be paged from: start with a fresh list.
      if (before) {
        this._load(this._shown);
        return;
      }
      this.error = e instanceof Error ? e : new Error(String(e));
    }
    this.loading = false;
    this.host.requestUpdate();
  }
}
