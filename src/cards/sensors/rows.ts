/* Rows that each open something: the window of an entity, the automations or a page. */
import { LitElement, css, nothing, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { rows, type RowOptions } from "@/foundation/row";
import { updateWindow } from "@/foundation/window";
import { runAction, type ActionConfig } from "@shared/actions";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { fmtNum, fmtState, moreInfo } from "@shared/util";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";

import { automationCount, openAutomations } from "./automations-window";

interface RowConfig {
  entity?: string;
  /** `automation`: a row for all of them, with how many there are. */
  domain?: string;
  name?: string;
  icon?: string;
  /** The second line, instead of the one from the entity. */
  secondary?: string;
  tap_action?: ActionConfig;
  /** What belongs to the entity, for its window. */
  related?: string[];
}

interface RowsConfig extends LovelaceCardConfig {
  rows: RowConfig[];
}

// The registries of Home Assistant, which the published type leaves out.
interface Registries {
  entities?: Record<
    string,
    {
      area_id?: string | null;
      device_id?: string | null;
      display_precision?: number | null;
    }
  >;
  devices?: Record<string, { area_id?: string | null }>;
  areas?: Record<string, { name?: string }>;
}

const EDITOR_SCHEMA = [
  {
    name: "rows",
    required: true,
    selector: {
      object: {
        multiple: true,
        label_field: "entity",
        description_field: "name",
        fields: {
          entity: { label: "Entity", selector: { entity: {} } },
          domain: {
            label: "Domain",
            selector: { select: { options: ["automation"] } },
          },
          name: { label: "Name", selector: { text: {} } },
          icon: { label: "Icon", selector: { icon: {} } },
          secondary: { label: "Secondary", selector: { text: {} } },
          tap_action: { label: "Tap action", selector: { ui_action: {} } },
          related: {
            label: "Related",
            selector: { entity: { multiple: true } },
          },
        },
      },
    },
  },
];

const AUTOMATIONS = "solar:bolt-bold-duotone";
const CLASS_ICON: Record<string, string> = {
  temperature: "solar:temperature-bold-duotone",
  humidity: "solar:waterdrop-bold-duotone",
  motion: "solar:running-round-bold-duotone",
  occupancy: "solar:running-round-bold-duotone",
  timestamp: "solar:calendar-bold-duotone",
};
const DOMAIN_ICON: Record<string, string> = {
  automation: AUTOMATIONS,
  person: "solar:user-bold-duotone",
};

@registerCard(
  "fibbers-rows",
  "Fibbers Rows",
  "Rows that open an entity, the automations or a page.",
)
export class FibbersRows extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: RowsConfig;

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
      }
    `,
  ];

  static getStubConfig(): RowsConfig {
    return { type: "custom:fibbers-rows", rows: [{ domain: "automation" }] };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  setConfig(config: RowsConfig): void {
    if (!config || !Array.isArray(config.rows))
      throw new Error("fibbers-rows: `rows` must be a list");
    this.config = config;
  }

  /** Its window has to hear of the new states, also on a page without the menu bar. */
  updated(): void {
    if (this.hass) updateWindow(this.hass);
  }

  private _area(id: string): string | undefined {
    const { entities, devices, areas } = this.hass as unknown as Registries;
    const entry = entities?.[id];
    const area = entry?.area_id || devices?.[entry?.device_id ?? ""]?.area_id;
    return areas?.[area ?? ""]?.name;
  }

  /** The number of a sensor, as "20.4°" or "45%". */
  private _figure(st: HassEntity): string | undefined {
    const n = Number(st.state);
    if (
      !st.entity_id.startsWith("sensor.") ||
      !st.state.trim() ||
      !Number.isFinite(n)
    )
      return undefined;
    const { entities } = this.hass as unknown as Registries;
    const decimals =
      entities?.[st.entity_id]?.display_precision ??
      st.state.split(".")[1]?.length ??
      0;
    const number = fmtNum(this.hass, n, decimals);
    const unit: string = st.attributes.unit_of_measurement ?? "";
    if (unit.startsWith("°")) return `${number}°`;
    if (unit === "%") return `${number}%`;
    return unit ? `${number} ${unit}` : number;
  }

  private _row(row: RowConfig): RowOptions {
    const hl = this.hass;
    const tap = row.tap_action;
    const action = tap && (() => runAction(tap, hl, this, row.entity));
    if (row.domain === "automation") {
      const { all, off } = automationCount(hl);
      return {
        name: row.name ?? t(hl, "automation.title"),
        icon: row.icon ?? AUTOMATIONS,
        second:
          row.secondary ??
          (off ? t(hl, "automation.off_count", { count: off }) : undefined),
        value: String(all),
        onOpen: action ?? (() => hl && openAutomations(hl)),
      };
    }
    const id = row.entity;
    if (!id)
      return {
        name: row.name ?? "",
        icon: row.icon,
        second: row.secondary,
        onOpen: action,
      };
    const st = hl?.states[id];
    if (!st)
      return {
        name: row.name ?? id,
        icon: "solar:danger-triangle-bold-duotone",
        offline: t(hl, "common.missing_entity", {
          entity: id,
          option: "rows",
        }),
      };
    const value = this._figure(st);
    return {
      name: row.name ?? st.attributes.friendly_name ?? id,
      icon:
        row.icon ??
        st.attributes.icon ??
        CLASS_ICON[st.attributes.device_class ?? ""] ??
        DOMAIN_ICON[id.split(".")[0]] ??
        "solar:widget-bold-duotone",
      second:
        row.secondary ??
        [this._area(id), value ? undefined : fmtState(hl, st)]
          .filter(Boolean)
          .join(", "),
      offline: st.state === "unavailable" ? t(hl, "common.offline") : undefined,
      value,
      onOpen:
        action ??
        (() =>
          moreInfo(this, id, {
            ...(row.name ? { name: row.name } : {}),
            ...(row.related ? { related: row.related } : {}),
          })),
    };
  }

  render(): TemplateResult | typeof nothing {
    if (!this.hass) return nothing;
    return rows(this.config.rows.map((row) => this._row(row)));
  }

  getCardSize(): number {
    return this.config.rows.length;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
