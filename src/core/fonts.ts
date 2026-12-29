/* The two fonts of the cards. They are added to the document: an `@font-face` in a shadow root does
 * nothing. Neither is asked from another site: Jersey 20 is in the bundle, Geist next to it, and
 * the font of the system shows until it is there. */
import { besideIcons } from "@shared/assets";
import jersey from "../../fonts/jersey-20.woff2?inline";

/** Once, when the bundle loads. A browser fetches a font only when a text needs it. */
export function addFonts(): void {
  document.fonts?.add(
    new FontFace("Geist", `url(${besideIcons("geist.woff2")})`, {
      weight: "100 900",
      display: "swap",
    }),
  );
  document.fonts?.add(new FontFace("Jersey 20", `url(${jersey})`));
}
