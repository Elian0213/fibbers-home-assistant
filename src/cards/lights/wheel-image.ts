/* The picture of the wheel: 34 by 34 blocks, drawn once. */
export type WheelKind = "color" | "white";

const BLOCKS = 34;
// How far out each part goes, as a part of the radius.
const RING_FROM = 0.58;
const WHITE_TO = { color: 0.48, white: 1 };
const WHITES = [
  [255, 152, 56],
  [255, 217, 160],
  [255, 246, 234],
  [230, 239, 255],
  [188, 210, 255],
];

// The ring, clockwise from the top.
const RING = [
  [255, 82, 75],
  [255, 147, 67],
  [253, 198, 55],
  [178, 209, 70],
  [104, 218, 88],
  [88, 218, 155],
  [73, 218, 219],
  [78, 167, 238],
  [92, 118, 255],
  [154, 100, 247],
  [225, 100, 255],
  [240, 92, 166],
];

type Rgb = number[];

const mix = (a: Rgb, b: Rgb, part: number): Rgb =>
  a.map((v, i) => Math.round(v + (b[i] - v) * part));

/** From warm on the left to cool on the right; `part` is 0 to 1. */
function whiteAt(part: number): Rgb {
  const at = part * (WHITES.length - 1);
  const i = Math.min(Math.floor(at), WHITES.length - 2);
  return mix(WHITES[i], WHITES[i + 1], at - i);
}

/** The color of a block, `x` and `y` from -1 to 1, or nothing outside the wheel. */
export function blockAt(kind: WheelKind, x: number, y: number): Rgb | null {
  const out = Math.hypot(x, y);
  const white = WHITE_TO[kind];
  if (out > 1) return null;
  if (out <= white) return whiteAt((x / white + 1) / 2);
  if (out < RING_FROM) return null;
  const hue = ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360;
  const strong = (out - RING_FROM) / (1 - RING_FROM);
  const at = hue / (360 / RING.length);
  const i = Math.floor(at);
  const color = mix(RING[i], RING[(i + 1) % RING.length], at - i);
  return mix([255, 255, 255], color, 0.4 + 0.6 * strong);
}

const made = new Map<WheelKind, string>();

/** As the value of `background-image`. */
export function wheelImage(kind: WheelKind): string {
  let image = made.get(kind);
  if (image) return image;
  const canvas = document.createElement("canvas");
  canvas.width = BLOCKS;
  canvas.height = BLOCKS;
  const draw = canvas.getContext("2d");
  for (let row = 0; row < BLOCKS; row += 1)
    for (let column = 0; column < BLOCKS; column += 1) {
      const place = (i: number): number => ((i + 0.5) / BLOCKS) * 2 - 1;
      const rgb = blockAt(kind, place(column), place(row));
      if (rgb && draw) {
        draw.fillStyle = `rgb(${rgb.join(",")})`;
        draw.fillRect(column, row, 1, 1);
      }
    }
  image = `url(${canvas.toDataURL()})`;
  made.set(kind, image);
  return image;
}
