/* When each bank connection was last read and whether the last try failed, how many of
 * the day's reads are used, and for an admin a button that reads the bank now
 * (bank_refresh). From the bridge's last-sync sensors, and its reads-today sensors when
 * those don't say the reads. A connection without a person is named by its accounts:
 *
 *   type: custom:fibbers-bank-status
 *   accounts:              # optional, names for them; else every balance sensor
 *     - { name: Joint, entity: sensor.examplebank_joint_balance } */
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx } from "@/foundation/variants";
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
} from "./lib/bank-sensors";
import { FinanceCard, type FinanceCardConfig } from "./lib/finance-card";
import { ago } from "./lib/format";
import { actionButton, bigHeading } from "./lib/parts";
import { bridgeWrite } from "./lib/store";

// The bridge reads every 8 hours unless set otherwise; past twice that a
// read was missed, which is worth a word.
const STALE_MS = 16 * 60 * 60 * 1000;

interface BankStatusConfig extends FinanceCardConfig {
  accounts?: AccountRef[];
}

const SCHEMA = [{ name: "accounts", selector: { object: {} } }];

@registerCard(
  "fibbers-bank-status",
  "Fibbers Bank Status",
  "When each bank was last read, the reads used today, and a button to read it now. Needs Fibbers Bridge.",
  { docs: "cards-finance-bank-status", preview: false },
)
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
      console.warn(line);
    });
  }

  protected content(): TemplateResult {
    const hl = this.hass;
    if (!hl) return this.loading();
    const banks = connections(hl, accountRefs(hl, this.config.accounts));
    if (!banks.length) return this.empty(t(hl, "money.status.none"));
    const reads = readsUsed(hl);
    const one = banks.every((b) => b.bank === banks[0].bank);
    return html`${bigHeading(
        t(hl, "money.status.title"),
        reads ? t(hl, "money.status.reads_of", { ...reads }) : "",
      )}
      <ul class="m-0 list-none p-0">
        ${banks.map((b) => this._bank(b, one))}
      </ul>
      ${hl.user?.is_admin ? this._readNow() : nothing}`;
  }

  /** `one`: every connection is with the same bank, so only who it is for matters. */
  private _bank(
    { bank, who, readAt, error }: Connection,
    one: boolean,
  ): TemplateResult {
    const hl = this.hass;
    let name = bank;
    if (who)
      name = one ? who : t(hl, "money.status.name", { bank, person: who });
    const stale = !readAt || Date.now() - Date.parse(readAt) > STALE_MS;
    return html`<li
      class="flex min-h-[48px] items-center justify-between gap-3 border-b border-line py-2 last:border-b-0"
    >
      <span class="min-w-0">
        <span class="block text-body text-ink">${name}</span>
        ${
          error
            ? html`<span class="block text-[13px] text-orange" title=${error}
                >${t(hl, "money.status.failed_short")}</span
              >`
            : nothing
        }
      </span>
      <span
        class="${cx(
          "shrink-0 text-right text-small",
          stale ? "font-semibold text-orange" : "text-muted",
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
        "min-h-12! w-full",
      )}
      <div role="status" class="text-small text-muted">
        ${this._outcome.map((line) => html`<p class="m-0 pt-2.5">${line}</p>`)}
      </div>
    </div>`;
  }
}
