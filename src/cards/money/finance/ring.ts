/* ================================================================== *
 * ring — a whole as a circle: its parts as arcs that start at the top and
 * go clockwise, and the labels around it. A ring is decoration for a screen
 * reader: its card has the same numbers as text.
 * ================================================================== */
import { html, svg, type TemplateResult } from "lit";

/** A part of the ring, from and to as shares of the whole. */
export interface Arc {
  from: number;
  to: number;
  /** A CSS colour. */
  color: string;
}

export interface RingSize {
  /** The width and height, in pixels. */
  size: number;
  stroke: number;
}

/** The space between two arcs, in pixels. */
const GAP = 2;

const share = (n: number): number => Math.min(1, Math.max(0, n));

/** The point at `at` (a share of the way round) on a circle. */
const point = (
  centre: number,
  radius: number,
  at: number,
): [number, number] => [
  centre + radius * Math.sin(2 * Math.PI * at),
  centre - radius * Math.cos(2 * Math.PI * at),
];

/** The SVG path of an arc, a gap shorter than its share; a tiny one keeps a sliver. */
export function arcPath({ from, to }: Arc, { size, stroke }: RingSize): string {
  const radius = (size - stroke) / 2;
  const length = to - from;
  const gap = Math.min(GAP / (2 * Math.PI * radius), length * 0.6);
  const at = (n: number): string =>
    point(size / 2, radius, n)
      .map((v) => v.toFixed(1))
      .join(" ");
  const large = length - gap > 0.5 ? 1 : 0;
  return `M${at(from + gap / 2)}A${radius} ${radius} 0 ${large} 1 ${at(to - gap / 2)}`;
}

/** The ring, as wide as `cls` makes it. */
export function ring(
  arcs: Arc[],
  shape: RingSize,
  cls = "block",
): TemplateResult {
  const { size, stroke } = shape;
  const drawn = arcs
    .map((a) => ({ ...a, from: share(a.from), to: share(a.to) }))
    .filter((a) => a.to - a.from > 0.0005);
  return html`<svg
    class="${cls}"
    width=${size}
    height=${size}
    viewBox="0 0 ${size} ${size}"
    fill="none"
    aria-hidden="true"
  >
    ${drawn.map((a) =>
      a.to - a.from > 0.9995
        ? svg`<circle cx=${size / 2} cy=${size / 2} r=${(size - stroke) / 2} stroke-width=${stroke} style="stroke: ${a.color}"></circle>`
        : svg`<path d=${arcPath(a, shape)} stroke-width=${stroke} style="stroke: ${a.color}"></path>`,
    )}
  </svg>`;
}

// ---- labels around it -------------------------------------------------------

export interface Stage extends RingSize {
  /** The room for the ring and its labels. */
  width: number;
  height: number;
}

export interface Label {
  text: string;
  /** Where it points, as a share of the way round. */
  at: number;
}

export interface PlacedLabel extends Label {
  left: number;
  top: number;
  width: number;
}

export const LABEL_HEIGHT = 20;
const FROM_RING = 8;
const BETWEEN = 2;

// Roboto at 14 px, rounded up, so a label is never wider than thought.
const CHAR: [RegExp, number][] = [
  [/[mwMW]/, 13],
  [/[A-Z]/, 9.5],
  [/\s/, 4],
  [/[fijlrt]/, 5.5],
  [/./, 8],
];

const textWidth = (text: string): number =>
  Math.ceil(
    [...text].reduce(
      (sum, c) => sum + (CHAR.find(([is]) => is.test(c))?.[1] ?? 8),
      0,
    ),
  );

/** How far the nearest point of a label is from the middle of the ring. */
function distance(
  l: Pick<PlacedLabel, "left" | "top" | "width">,
  { width, height }: Stage,
): number {
  const to = (from: number, length: number, centre: number): number =>
    centre - Math.min(from + length, Math.max(from, centre));
  return Math.hypot(
    to(l.left, l.width, width / 2),
    to(l.top, LABEL_HEIGHT, height / 2),
  );
}

function place(label: Label, stage: Stage): PlacedLabel {
  const w = textWidth(label.text);
  const [sin, cos] = [
    Math.sin(2 * Math.PI * label.at),
    Math.cos(2 * Math.PI * label.at),
  ];
  const free = stage.size / 2 + FROM_RING;
  // The side that faces the ring touches the point the label belongs to.
  const at = (radius: number): PlacedLabel => ({
    ...label,
    width: w,
    left: stage.width / 2 + radius * sin - (w * (1 - sin)) / 2,
    top: stage.height / 2 - radius * cos - (LABEL_HEIGHT * (1 + cos)) / 2,
  });
  // On a slant its corner is nearer than that: move it out as far as it is in.
  const first = at(free);
  return at(2 * free - Math.min(free, distance(first, stage)));
}

const within = (l: PlacedLabel, { width, height }: Stage): boolean =>
  l.left >= 0 &&
  l.top >= 0 &&
  l.left + l.width <= width &&
  l.top + LABEL_HEIGHT <= height;

const apart = (a: PlacedLabel, b: PlacedLabel): boolean =>
  a.left + a.width + BETWEEN <= b.left ||
  b.left + b.width + BETWEEN <= a.left ||
  a.top + LABEL_HEIGHT <= b.top ||
  b.top + LABEL_HEIGHT <= a.top;

const PASSES = 12;
// Further than this from its slice a date seems to belong to another.
const DRIFT = 16;

/** Neighbours that overlap, moved apart the short way. */
function spread(labels: PlacedLabel[]): PlacedLabel[] {
  const out = labels.map((l) => ({ ...l }));
  for (let pass = 0; pass < PASSES; pass += 1)
    out.slice(1).forEach((_, i) => {
      const [a, b] = [out[i], out[i + 1]];
      if (apart(a, b)) return;
      const right = a.left + a.width + BETWEEN - b.left;
      const left = b.left + b.width + BETWEEN - a.left;
      const down = a.top + LABEL_HEIGHT - b.top;
      const up = b.top + LABEL_HEIGHT - a.top;
      const x = right < left ? right : -left;
      const y = down < up ? down : -up;
      const [axis, by] =
        Math.abs(x) < Math.abs(y)
          ? (["left", x] as const)
          : (["top", y] as const);
      a[axis] -= by / 2;
      b[axis] += by / 2;
    });
  return out.every(
    (l, i) =>
      Math.hypot(l.left - labels[i].left, l.top - labels[i].top) <= DRIFT,
  )
    ? out
    : labels;
}

const allFit = (labels: PlacedLabel[], stage: Stage): boolean =>
  labels.every(
    (l, i) =>
      within(l, stage) &&
      distance(l, stage) >= stage.size / 2 + BETWEEN &&
      labels.slice(i + 1).every((other) => apart(l, other)),
  );

/**
 * The labels that fit: all of them, up to `most`, or else the first and the
 * last, or else the first alone.
 */
export function placeLabels(
  labels: Label[],
  stage: Stage,
  most: number,
): PlacedLabel[] {
  const placed = labels.map((l) => place(l, stage));
  const ends = placed.length > 1 ? [placed[0], placed[placed.length - 1]] : [];
  const choices = [
    placed.length <= most ? placed : [],
    ends,
    placed.slice(0, 1),
  ];
  return choices.map(spread).find((c) => c.length && allFit(c, stage)) ?? [];
}
