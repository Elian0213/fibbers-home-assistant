import { css, LitElement, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { updateWindow } from "@/foundation/window";
import { hassChanged } from "@shared/hass-gate";
import { twSheet } from "@shared/tw";
import type {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardConfig,
} from "@/types/home-assistant";

/** What the cards for the home share: they draw only when one of their own entities changed. */
export abstract class HomeCard<C extends LovelaceCardConfig>
  extends LitElement
  implements LovelaceCard
{
  @property({ attribute: false }) hass?: HomeAssistant;

  @state() protected config!: C;

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
        container-type: inline-size;
      }
    `,
  ];

  /** The entities it shows. */
  protected abstract watched(): string[];

  protected abstract content(): TemplateResult;

  /** Why the config can't work, or nothing. */
  protected abstract problem(config: C): string | undefined;

  setConfig(config: C): void {
    const problem = config ? this.problem(config) : "config is required";
    if (problem) throw new Error(`${this.localName}: ${problem}`);
    this.config = config;
  }

  protected shouldUpdate(changed: Map<PropertyKey, unknown>): boolean {
    // Its window may show more than the card, and there can be no menu bar to tell it.
    if (changed.has("hass") && this.hass) updateWindow(this.hass);
    return !!this.config && hassChanged(changed, this.hass, this.watched());
  }

  render(): TemplateResult {
    return this.content();
  }

  getCardSize(): number {
    return 1;
  }

  getGridOptions(): { columns: number | string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
