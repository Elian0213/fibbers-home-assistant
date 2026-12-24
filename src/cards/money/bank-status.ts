/* ================================================================== *
 * fibbers-bank-status — when each bank connection was last read and
 * whether the last try failed, how many of the day's reads are used, and
 * for an admin a button that reads the bank now (bank_refresh). From the
 * bridge's last-sync sensors, and its reads-today sensors when those don't
 * say the reads. A connection without a person is named by its accounts:
 *
 *   type: custom:fibbers-bank-status
 *   accounts:              # optional, names for them; else every balance sensor
 *     - { name: Joint, entity: sensor.examplebank_joint_balance }
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { errorText, type BankRefreshResult } from "./bank-api";
import {
  accountRefs,
  accountsProblem,
  bankSensors,
  connections,
  readsUsed,
  type AccountRef,
  type Connection,
} from "./finance/bank-sensors";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { ago } from "./finance/format";
import { actionButton, cardTitle } from "./finance/parts";
import { bridgeWrite } from "./finance/store";

// The bridge reads every 8 hours unless set otherwise; past twice that a
// read was missed, which is worth a word.
const STALE_MS = 16 * 60 * 60 * 1000;

export interface BankStatusConfig extends FinanceCardConfig {
  accounts?: AccountRef[];
}

const SCHEMA = [{ name: "accounts", selector: { object: {} } }];

/** When the bank was read, and a button to read it now. */
@customElement("fibbers-bank-status")
export class FibbersBankStatus extends FinanceCard<BankStatusConfig> {
  protected readonly grid = { rows: 4 };

  protected readonly waits = true;

  @state() private _busy = false;

  /** What the last "Read the bank now" did, per bank. */
  @state() private _outcome: string[] = [];

  /** The minute "Read … ago" was worked out in; it ticks while shown. */
  @state() private _minute = 0;

  private _clock?: ReturnType<typeof setInterval>;

  // The errors in the browser's log, each once.
  private _logged = new Set<string>();

  connectedCallback(): void {
    super.connectedCallback();
    this._clock = setInterval(() => {
      this._minute += 1;
    }, 60_000);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearInterval(this._clock);
  }

  static getStubConfig(): BankStatusConfig {
    return { type: "custom:fibbers-bank-status" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** `accounts` must be a list of names and balance sensors. */
  protected configProblem(config: BankStatusConfig): string | null {
    return accountsProblem(config.accounts);
  }

  /** The last-sync and reads-today sensors. */
  protected watched(): string[] {
    return [
      ...bankSensors(this.hass, "last_sync"),
      ...bankSensors(this.hass, "reads_today"),
    ];
  }

  private async _read(): Promise<void> {
    const hl = this.hass;
    if (!hl || this._busy) return;
    this._busy = true;
    try {
      const { results } = await bridgeWrite(hl, "bank_refresh", {});
      this._outcome = results.map((r) => this._said(r));
    } catch (e) {
      this._outcome = [errorText(e)];
    } finally {
      this._busy = false;
    }
  }

  // One bank's answer, in words.
  private _said(r: BankRefreshResult["results"][number]): string {
    const hl = this.hass;
    const text =
      r.status === "error"
        ? (r.message ?? t(hl, "money.status.result.error"))
        : t(hl, `money.status.result.${r.status}`, {
            count: r.retry_in_min ?? "",
          });
    return `${r.title}: ${text}`;
  }

  /** Why a read failed doesn't fit the card, so it goes to the log. */
  protected updated(): void {
    if (!this.hass) return;
    connections(this.hass, []).forEach(({ bank, error }) => {
      const line = `fibbers: reading ${bank} failed: ${error}`;
      if (!error || this._logged.has(line)) return;
      this._logged.add(line);
      // eslint-disable-next-line no-console -- the full message, for whoever looks into it
      console.warn(line);
    });
  }

  /** The connections, and the button. */
  protected content(): TemplateResult {
    const hl = this.hass;
    if (!hl) return this.loading();
    const banks = connections(hl, accountRefs(hl, this.config.accounts));
    if (!banks.length) return this.empty(t(hl, "money.status.none"));
    const reads = readsUsed(hl);
    return html`${cardTitle(
        t(hl, "money.status.title"),
        reads ? t(hl, "money.status.reads_of", { ...reads }) : nothing,
      )}
      <ul class="m-0 list-none p-0">
        ${banks.map((b) => this._bank(b))}
      </ul>
      ${hl.user?.is_admin ? this._readNow() : nothing}`;
  }

  private _bank({ bank, who, readAt, error }: Connection): TemplateResult {
    const hl = this.hass;
    const stale = !readAt || Date.now() - Date.parse(readAt) > STALE_MS;
    return html`<li
      class="flex min-h-[48px] items-center justify-between gap-3 border-b border-line py-2 last:border-b-0"
    >
      <span class="min-w-0">
        <span class="block text-[15px] font-medium text-ink"
          >${who ? t(hl, "money.status.name", { bank, person: who }) : bank}</span
        >
        ${
          error
            ? html`<span class="block text-[13px] text-ambertx" title=${error}
                >${t(hl, "money.status.failed_short")}</span
              >`
            : nothing
        }
      </span>
      <span
        class="${cx(
          "shrink-0 text-right text-[14px]",
          stale ? "font-semibold text-ambertx" : "text-ink2",
        )}"
        >${readAt ? ago(hl, readAt) : t(hl, "money.status.never")}</span
      >
    </li>`;
  }

  private _readNow(): TemplateResult {
    const hl = this.hass;
    return html`<div class="grid grid-cols-1">
      ${actionButton(
        t(hl, this._busy ? "money.status.reading" : "money.status.read"),
        () => this._read(),
        "w-full",
      )}
      <div role="status" class="text-[14px] text-ink2">
        ${this._outcome.map((line) => html`<p class="m-0 pt-2.5">${line}</p>`)}
      </div>
    </div>`;
  }
}
