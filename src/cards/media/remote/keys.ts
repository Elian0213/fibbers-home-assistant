/* What the keys do while the remote has the focus. */

/** What {@link remoteKey} needs of the card. */
export interface KeyHost {
  send(key: string): void;
  playPause(): void;
  volumeStep(way: 1 | -1): void;
  mute(): void;
}

const ARROWS: Record<string, string> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};
export const PAD = "[role=application]";
// On a button these press it.
const PRESS = ["Enter", " "];

/** A key that isn't ours goes on to Home Assistant, which has shortcuts of its own. */
export function remoteKey(host: KeyHost, e: KeyboardEvent): void {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
  const on = e.composedPath()[0] as HTMLElement | undefined;
  if (on?.isContentEditable || on?.matches?.("input, textarea, select")) return;
  if (PRESS.includes(e.key) && on?.matches?.("button")) return;
  // On a slider the arrows are the slider's.
  if (e.key in ARROWS && on?.matches?.("[role=slider]")) return;
  const does: Record<string, () => void> = {
    Enter: () => host.send("ok"),
    Backspace: () => host.send("back"),
    Escape: () => host.send("back"),
    " ": () => host.playPause(),
    "+": () => host.volumeStep(1),
    "=": () => host.volumeStep(1),
    "-": () => host.volumeStep(-1),
    _: () => host.volumeStep(-1),
    m: () => host.mute(),
    M: () => host.mute(),
  };
  // On the pad it chooses, as on any other button.
  if (on?.matches?.(PAD)) does[" "] = does.Enter;
  const act = e.key in ARROWS ? () => host.send(ARROWS[e.key]) : does[e.key];
  if (!act) return;
  e.preventDefault();
  e.stopPropagation();
  act();
}
