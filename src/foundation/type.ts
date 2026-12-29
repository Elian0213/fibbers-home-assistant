/** The type scale, for every card. The sizes are in styles/tailwind.css. */
export const type = {
  caption: "text-caption",
  small: "text-small",
  body: "text-body",
  name: "text-body leading-[22px] font-semibold",
  button: "text-button font-semibold",
  heading: "text-heading font-bold",
  title: "text-title font-bold tracking-[-0.02em]",
  /** The one big number: of a tile, and of a window. In the pixel font. */
  figure: "text-figure font-number tabular-nums",
  number: "text-number font-number tabular-nums",
} as const;
