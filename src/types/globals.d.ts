/** Ambient globals Fibbers sets on `window` (the card-picker registry + debug handle). */
interface CardSuggestion {
  config: { type: string } & Record<string, unknown>;
  label?: string;
}

interface CustomCardEntry {
  type: string;
  name?: string;
  description?: string;
  preview?: boolean;
  documentationURL?: string;
  /** Since Home Assistant 2026.6: the card as the picker offers it for one entity. */
  getEntitySuggestion?: (
    hass: import("./home-assistant").HomeAssistant,
    entityId: string,
  ) => CardSuggestion | CardSuggestion[] | null;
}

declare global {
  /** package.json `version`, injected by Vite's `define` at build time. */
  // eslint-disable-next-line @typescript-eslint/naming-convention -- define-style build constant
  const __FIBBERS_VERSION__: string;

  interface Window {
    /** Home Assistant's custom-card picker registry. */
    customCards?: CustomCardEntry[];
    /** Debug/preview handle exposed by the entry point. */
    FIBBERS?: Record<string, unknown>;
  }
}

export {};
