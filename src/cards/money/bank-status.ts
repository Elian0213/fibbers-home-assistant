/* ================================================================== *
 * fibbers-bank-status — "Is the bank data fresh?" When each bank was last
 * read (and why the last try failed, if it did), how many of the day's
 * reads are used, and for an admin a button that reads the bank now
 * (bank_refresh). From the bridge's last-sync and reads-today sensors.
 * Under each bank, the accounts it reads:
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
import { numOr, str } from "./finance/attrs";
import {
  accountRefs,
  accountsOf,
  accountsProblem,
  bankSensors,
  deviceName,
  type AccountRef,
} from "./finance/bank-sensors";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { ago } from "./finance/format";
import { actionButton, cardTitle, TONE } from "./finance/parts";
import { bridgeWrite } from "./finance/store";

// Banks allow about four reads a day (fibbers-bridge, ReadsTodaySensor).
const READS_A_DAY = 4;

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

  @state() private _busy = false;

  /** What the last "Read the bank now" did, per bank. */
  @state() private _outcome: string[] = [];

  /** The minute "Read … ago" was worked out in; it ticks while shown. */
  @state() private _minute = 0;

  private _clock?: ReturnType<typeof setInterval>;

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
            minutes: r.retry_in_min ?? "",
          });
    return `${r.title}: ${text}`;
  }

  /** The banks, the reads used, the note and the button. */
  protected content(): TemplateResult {
    const hl = this.hass;
    if (!hl) return this.loading();
    const banks = bankSensors(hl, "last_sync");
    if (!banks.length) return this.empty(t(hl, "money.status.none"));
    const reads = Math.max(
      0,
      ...bankSensors(hl, "reads_today").map((id) =>
        numOr(hl.states[id]?.state, 0),
      ),
    );
    return html`${cardTitle(t(hl, "money.status.title"))}
      <ul class="m-0 grid list-none gap-2 p-0">
        ${banks.map((id) => html`<li>${this._bank(id)}</li>`)}
      </ul>
      <p
        class="${cx(
          "m-0 text-[15px]",
          reads >= READS_A_DAY ? TONE.reserved.text : "text-ink",
        )}"
      >
        ${t(hl, "money.status.reads", { used: reads, of: READS_A_DAY })}
      </p>
      <p class="m-0 text-[13.5px] text-ink2">${t(hl, "money.status.note")}</p>
      ${
        hl.user?.is_admin
          ? html`<div>
              ${actionButton(
                this._busy
                  ? t(hl, "money.status.reading")
                  : t(hl, "money.status.read"),
                () => this._read(),
              )}
            </div>`
          : nothing
      }
      <div role="status" class="text-[14px] text-ink2">
        ${this._outcome.map((line) => html`<p class="m-0">${line}</p>`)}
      </div>`;
  }

  private _bank(id: string): TemplateResult {
    const hl = this.hass;
    const st = hl?.states[id];
    const name = deviceName(hl, id) || str(st?.attributes.friendly_name) || id;
    const when = Date.parse(st?.state ?? "");
    const failed = str(st?.attributes.last_error);
    const accounts = accountsOf(
      hl,
      id,
      accountRefs(hl, this.config.accounts),
    ).join(" · ");
    const stale = !Number.isFinite(when) || Date.now() - when > STALE_MS;
    return html`<span class="block text-[15px] font-semibold text-ink"
        >${name}</span
      >
      ${
        accounts
          ? html`<span class="block truncate text-[13.5px] text-ink2"
              >${accounts}</span
            >`
          : nothing
      }
      <span
        class="${cx(
          "block text-[14px]",
          stale ? TONE.reserved.text : "text-ink2",
        )}"
        >${
          Number.isFinite(when)
            ? t(hl, "money.status.read_ago", { ago: ago(hl, st!.state) })
            : t(hl, "money.status.never")
        }</span
      >
      ${
        failed
          ? html`<span class="${cx("block text-[13.5px]", TONE.reserved.text)}"
              >${t(hl, "money.status.failed", { message: failed })}</span
            >`
          : nothing
      }`;
  }
}
