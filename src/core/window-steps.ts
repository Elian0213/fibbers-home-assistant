const KEY = "fibWindow";

/** The level of the window whose step the history is at; 0 is the page itself. */
const at = (): number => Number(window.history.state?.[KEY] ?? 0);

let wanted = 0;
let moving = false; // a step back of our own is under way: the browser takes its time
let tell: (level: number) => void = () => {};
let leaving: ((ownStep: boolean) => void) | null = null;
let kept = 1; // the steps that stay when leaving

const go = (by: number): void => {
  moving = true;
  window.history.go(by);
};

function settle(): void {
  if (moving) return;
  const now = at();
  if (leaving) {
    if (now > kept) {
      go(kept - now);
      return;
    }
    const then = leaving;
    leaving = null;
    wanted = 0;
    then(now > 0);
  } else if (now > wanted) {
    go(wanted - now);
  } else {
    for (let level = now + 1; level <= wanted; level += 1)
      window.history.pushState({ [KEY]: level }, "");
  }
}

function onPopState(): void {
  if (moving) {
    moving = false;
    settle();
  } else if (at() < wanted) {
    wanted = at();
    tell(wanted);
  }
  if (!wanted && !moving) window.removeEventListener("popstate", onPopState);
}

/**
 * Give an open window a step in the history per level, so the back button closes a level and not
 * the page. `onBack` hears the level that is left when somebody goes back.
 */
export function setWindowLevel(
  level: number,
  onBack: (level: number) => void,
): void {
  wanted = level;
  tell = onBack;
  window.addEventListener("popstate", onPopState);
  settle();
  if (!wanted && !moving) window.removeEventListener("popstate", onPopState);
}

/**
 * After a reload the window is gone and its steps aren't: take them out. Once, at the start.
 */
export function dropOldSteps(): void {
  if (!at()) return;
  wanted = 0;
  window.addEventListener("popstate", onPopState);
  settle();
}

/**
 * Leave for another page. The steps of a window go first; the last one stays for the page to
 * replace, and `then` hears whether it's there. With `all` that one goes too.
 */
export function leaveWindow(
  then: (ownStep: boolean) => void,
  all = false,
): void {
  if (moving || at()) window.addEventListener("popstate", onPopState);
  leaving = then;
  kept = all ? 0 : 1;
  settle();
}
