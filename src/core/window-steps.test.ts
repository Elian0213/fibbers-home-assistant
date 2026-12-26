import { beforeEach, describe, expect, test } from "bun:test";

type State = Record<string, unknown> | null;

/** The history of a browser: a step back only happens a moment later. */
const fake = () => {
  const steps: { path: string; state: State }[] = [
    { path: "/before", state: null },
    { path: "/home", state: null },
  ];
  let at = 1;
  const heard = new Set<() => void>();
  const history = {
    get state() {
      return steps[at].state;
    },
    pushState(state: State, _: string, path = steps[at].path) {
      steps.splice(at + 1);
      steps.push({ path, state });
      at += 1;
    },
    replaceState(state: State, _: string, path = steps[at].path) {
      steps[at] = { path, state };
    },
    go(by: number) {
      setTimeout(() => {
        at += by;
        [...heard].forEach((fn) => fn());
      });
    },
  };
  const window = {
    history,
    // The address without its `#`, and the `#`: a change of it is a step like any other.
    location: {
      get pathname() {
        return steps[at].path.split("#")[0];
      },
      search: "",
      get hash() {
        return steps[at].path.match(/#.*/)?.[0] ?? "";
      },
    },
    addEventListener: (name: string, fn: () => void) =>
      name === "popstate" && heard.add(fn),
    removeEventListener: (_: string, fn: () => void) => heard.delete(fn),
    dispatchEvent: () => true,
  };
  return {
    window,
    /** The paths up to where it is, with the level of a window behind it. */
    steps: () =>
      steps
        .slice(1, at + 1)
        .map(({ path, state }) => `${path}${state?.fibWindow ?? ""}`),
    listeners: () => heard.size,
    back: async () => {
      history.go(-1);
      await Bun.sleep(5);
    },
  };
};

let page: ReturnType<typeof fake>;
let level: number | null;
beforeEach(() => {
  page = fake();
  level = null;
  Object.assign(globalThis, { window: page.window });
});
const load = async () => {
  const { setWindowLevel } = await import("./window-steps");
  const { navigate } = await import("../shared/util");
  return {
    navigate,
    show: (n: number) =>
      setWindowLevel(n, (now) => {
        level = now;
      }),
  };
};
const settled = () => Bun.sleep(15);

test("each level is a step, and back takes one away", async () => {
  const { show } = await load();
  show(1);
  show(2);
  expect(page.steps()).toEqual(["/home", "/home1", "/home2"]);
  await page.back();
  expect([level, page.steps()]).toEqual([1, ["/home", "/home1"]]);
  await page.back();
  expect([level, page.steps()]).toEqual([0, ["/home"]]);
  expect(page.listeners()).toBe(0);
});

test("closing takes out every step, and nobody hears of it", async () => {
  const { show } = await load();
  show(1);
  show(2);
  show(0);
  await settled();
  expect([level, page.steps()]).toEqual([null, ["/home"]]);
  expect(page.listeners()).toBe(0);
});

test("opened again before the step back is done, it has its step", async () => {
  const { show } = await load();
  show(1);
  show(0);
  show(1);
  await settled();
  expect([level, page.steps()]).toEqual([null, ["/home", "/home1"]]);
  show(0);
  await settled();
});

test.each([1, 2])(
  "another page takes the place of a window at level %i",
  async (depth) => {
    const { show, navigate } = await load();
    show(1);
    show(depth);
    navigate("/plan");
    await settled();
    expect(page.steps()).toEqual(["/home", "/plan"]);
    show(0); // the window hears of the other page
    await settled();
    expect([level, page.steps()]).toEqual([null, ["/home", "/plan"]]);
  },
);

test.each([1, 2])(
  "closing at level %i and going to another page in one go",
  async (depth) => {
    const { show, navigate } = await load();
    show(1);
    show(depth);
    show(0);
    navigate("/plan");
    await settled();
    expect(page.steps()).toEqual(["/home", "/plan"]);
  },
);

test("replacing the page takes every step out first", async () => {
  const { show, navigate } = await load();
  show(1);
  show(2);
  navigate("/plan", { replace: true });
  await settled();
  expect(page.steps()).toEqual(["/plan"]);
});

test.each([1, 2])(
  "a reload with a window at level %i open leaves no steps",
  async (depth) => {
    const { dropOldSteps } = await import("./window-steps");
    dropOldSteps();
    expect(page.listeners()).toBe(0);
    for (let n = 1; n <= depth; n += 1)
      page.window.history.pushState({ fibWindow: n }, "");
    dropOldSteps();
    await settled();
    expect([page.steps(), page.listeners()]).toEqual([["/home"], 0]);
  },
);

test("without a window it goes there at once, as before", async () => {
  const { navigate } = await load();
  navigate("/plan");
  expect(page.steps()).toEqual(["/home", "/plan"]);
  navigate("/more", { replace: true });
  expect(page.steps()).toEqual(["/home", "/more"]);
});

describe("a sheet with an address", () => {
  /** The page went to `#hall`, and its sheet opens. */
  const open = async (came: boolean) => {
    const { sheetStep } = await import("./window-steps");
    page.window.history.pushState(null, "", "/home#hall");
    sheetStep(came);
    return load();
  };

  test("its address is the step: closing it takes the address out", async () => {
    const { show } = await open(true);
    show(1);
    expect(page.steps()).toEqual(["/home", "/home#hall1"]);
    show(0);
    await settled();
    expect(page.steps()).toEqual(["/home"]);
  });

  test("a lamp in it is a level deeper, and back returns to the sheet", async () => {
    const { show } = await open(true);
    show(1);
    show(2);
    expect(page.steps()).toEqual(["/home", "/home#hall1", "/home#hall2"]);
    await page.back();
    expect([level, page.steps()]).toEqual([1, ["/home", "/home#hall1"]]);
    show(0);
    await settled();
  });

  test("a page opened at that address gets the page itself under it", async () => {
    const { sheetStep } = await import("./window-steps");
    page.window.history.replaceState(null, "", "/home#hall");
    sheetStep(false);
    const { show } = await load();
    show(1);
    expect(page.steps()).toEqual(["/home", "/home#hall1"]);
    await page.back();
    expect([level, page.steps()]).toEqual([0, ["/home"]]);
  });

  test.each([1, 2])(
    "after a reload at level %i the sheet is still there, once",
    async (depth) => {
      const { show } = await open(true);
      show(1);
      show(depth);
      const { dropOldSteps, sheetStep } = await import("./window-steps");
      dropOldSteps();
      sheetStep(false);
      show(1);
      await settled();
      expect(page.steps()).toEqual(["/home", "/home#hall1"]);
      show(0);
      await settled();
      expect(page.steps()).toEqual(["/home"]);
    },
  );

  test("another page takes its place", async () => {
    const { show, navigate } = await open(true);
    show(1);
    show(2);
    navigate("/plan");
    await settled();
    expect(page.steps()).toEqual(["/home", "/plan"]);
    show(0);
  });
});
