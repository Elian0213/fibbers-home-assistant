/* The window with every app of a player. */
import type { TemplateResult } from "lit";

import { registerElement } from "@core/register";
import { choice } from "@/foundation/button";
import { noAnswer } from "@/foundation/switch";
import { openBody, WindowBody } from "@/foundation/window-body";
import { t } from "@shared/i18n";
import type { HomeAssistant } from "@/types/home-assistant";

import type { App } from "./device";

interface Apps {
  /** The device, for when it doesn't answer. */
  name: string;
  entity: string;
  apps: App[];
}

@registerElement("fibbers-apps-window")
export class FibbersAppsWindow extends WindowBody<Apps> {
  protected content(): TemplateResult {
    const { hass } = this;
    const { entity, apps } = this.config;
    const now = hass?.states[entity]?.attributes.source;
    return choice(
      apps.map(({ name, source = name, icon }) => ({
        label: name,
        icon,
        on: source === now,
        onTap: () => {
          Promise.resolve(
            hass?.callService("media_player", "select_source", {
              entity_id: entity,
              source,
            }),
          ).catch(() => noAnswer(hass, this.config.name));
        },
      })),
      { grid: "grid-cols-2", beside: true, label: t(hass, "remote.apps") },
    );
  }
}

/** Every app of a player. */
export const openApps = (hass: HomeAssistant, config: Apps): void =>
  openBody("fibbers-apps-window", config, {
    heading: t(hass, "remote.apps_on", { name: config.name }),
    hass,
  });
