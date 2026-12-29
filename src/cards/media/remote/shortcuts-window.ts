import { openCards } from "@/foundation/window-cards";
import type { ButtonConfig } from "@cards/home/buttons";
import { t } from "@shared/i18n";
import type { HassEntity, HomeAssistant } from "@/types/home-assistant";

import { supports } from "../player-state";

/** The buttons of `shortcuts:`, and previous and next when the player has them. */
export function openShortcuts(
  hass: HomeAssistant,
  shortcuts: ButtonConfig[],
  player: HassEntity | undefined,
): void {
  const skip = (
    [
      ["PREVIOUS", "media_previous_track", "previous", "alt-arrow-left"],
      ["NEXT", "media_next_track", "next", "alt-arrow-right"],
    ] as const
  )
    .filter(([feature]) => supports(player, feature))
    .map(([, service, name, icon]) => ({
      name: t(hass, `media.${name}`),
      icon: `solar:${icon}-bold-duotone`,
      tap_action: {
        action: "perform-action",
        perform_action: `media_player.${service}`,
        target: { entity_id: player?.entity_id },
      },
    }));
  openCards({
    heading: t(hass, "remote.shortcuts"),
    cards: [
      { type: "custom:fibbers-buttons", buttons: shortcuts },
      ...(skip.length
        ? [
            {
              type: "custom:fibbers-title",
              variant: "part",
              title: t(hass, "remote.what_plays"),
            },
            { type: "custom:fibbers-buttons", buttons: skip },
          ]
        : []),
    ],
    hass,
  });
}
