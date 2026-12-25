type Decorator = (cls: CustomElementConstructor) => void;

/** Defines the element of a window or a sheet. A second load of the bundle leaves it alone. */
export const registerElement =
  (tag: string): Decorator =>
  (cls) => {
    if (!customElements.get(tag)) customElements.define(tag, cls);
  };

/** Defines a card and adds it to Home Assistant's card picker, in the order index.ts loads them. */
export const registerCard =
  (tag: string, name: string, description: string): Decorator =>
  (cls) => {
    registerElement(tag)(cls);
    window.customCards ??= [];
    if (window.customCards.some((one) => one.type === tag)) return;
    window.customCards.push({
      type: tag,
      name,
      description,
      preview: true, // live thumbnail in the card picker (getStubConfig)
      documentationURL: "https://elian0213.github.io/fibbers-home-assistant/",
    });
  };
