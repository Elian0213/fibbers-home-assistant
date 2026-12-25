const KEY = "fibWindow";
const SHEET = "fibSheet"; // the first level is a sheet with an address: its `#` is the step

/** The level of the window whose step the history is at; 0 is the page itself. */
const at = (): number => Number(window.history.state?.[KEY] ?? 0);

const isSheet = (): boolean => !!window.history.state?.[SHEET];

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
    const mark = isSheet() ? { [SHEET]: true } : {};
    for (let level = now + 1; level <= wanted; level += 1)
      window.history.pushState({ [KEY]: level, ...mark }, "");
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
 * After a reload the window is gone and its steps aren't: take them out, except that of a sheet,
 * which opens again. Once, at the start.
 */
export function dropOldSteps(): void {
  if (!at()) return;
  wanted = isSheet() ? 1 : 0;
  window.addEventListener("popstate", onPopState);
  settle();
}

/**
 * The address of a sheet is the step of its window. Call it before the sheet opens.
 * @param came — the page went to the address just now, so the page itself is under it. If not, it
 *   was opened there: then the page gets a step of its own first.
 */
export function sheetStep(came: boolean): void {
  if (at()) return;
  const { pathname, search, hash } = window.location;
  const mark = { [KEY]: 1, [SHEET]: true };
  if (came) {
    window.history.replaceState({ ...window.history.state, ...mark }, "");
    return;
  }
  window.history.replaceState(window.history.state, "", pathname + search);
  window.history.pushState(mark, "", pathname + search + hash);
}

/** The page is at the address of a sheet: whoever closes a window for it leaves the steps alone. */
export const atSheet = (): boolean => at() === 1 && isSheet();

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
