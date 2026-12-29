import { openCards } from "@/foundation/window-cards";
import type { ButtonConfig } from "@cards/home/buttons";
import { t } from "@shared/i18n";
import type { HomeAssistant } from "@/types/home-assistant";

/** The buttons of `shortcuts:`, and what can be done with what plays. */
export function openShortcuts(
  hass: HomeAssistant,
  shortcuts: ButtonConfig[],
  skips: ButtonConfig[],
): void {
  const card = (buttons: ButtonConfig[]) => ({
    type: "custom:fibbers-buttons",
    columns: 2,
    buttons,
  });
  const title = {
    type: "custom:fibbers-title",
    variant: "part",
    title: t(hass, "remote.what_plays"),
  };
  openCards({
    heading: t(hass, "remote.shortcuts"),
    cards: [card(shortcuts), ...(skips.length ? [title, card(skips)] : [])],
    hass,
    raised: true,
  });
}
