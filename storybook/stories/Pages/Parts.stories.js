import { expect, fireEvent, userEvent, waitFor } from "storybook/test";

import "../../src/parts-page.js";
import { deepAll, deepText } from "../../src/shows.js";
import { inEnglish, previewLanguage } from "../../src/story.js";

const PHONE = { name: "Phone", styles: { width: "390px", height: "844px" } };
const SMALL = { name: "Small", styles: { width: "320px", height: "640px" } };
const TABLET = { name: "Tablet", styles: { width: "900px", height: "900px" } };
const DESKTOP = {
  name: "Desktop",
  styles: { width: "1920px", height: "1080px" },
};

export default {
  title: "Pages/Parts",
  parameters: {
    layout: "fullscreen",
    viewport: {
      options: { phone: PHONE, small: SMALL, tablet: TABLET, desktop: DESKTOP },
    },
  },
  render: () => {
    const page = document.createElement("parts-page");
    page.hass = { locale: { language: previewLanguage() } };
    return page;
  },
};

const visible = (el) => {
  const box = el.getBoundingClientRect();
  return box.width > 1 && box.height > 1;
};

/** Nothing under 12 px or 44 × 44 px, and nothing wider than the page. */
const fits = async ({ canvasElement }) => {
  const page = canvasElement.querySelector("parts-page");
  await page.updateComplete;
  const all = deepAll(page, "*").filter(visible);
  const small = all
    .filter((el) =>
      [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()),
    )
    .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 12);
  expect(small.map(deepText)).toEqual([]);
  const controls = all.filter((el) =>
    el.matches("button, a[href], [role=slider]"),
  );
  expect(controls.length).toBeGreaterThan(15);
  const tight = controls.filter((el) => {
    const { width, height } = el.getBoundingClientRect();
    return width < 44 || height < 44;
  });
  expect(tight.map((el) => el.outerHTML)).toEqual([]);
  const { right } = page.getBoundingClientRect();
  const wide = all.filter((el) => el.getBoundingClientRect().right > right + 1);
  expect(wide.map((el) => el.outerHTML.slice(0, 120))).toEqual([]);
};

/** Every shared part in its states. */
export const Parts = {
  globals: { viewport: { value: "phone" } },
  play: fits,
};

// The rest only runs in the tests.
const test = (viewport, play) => ({
  globals: { viewport: { value: viewport } },
  tags: ["!dev", "!autodocs"],
  ...play,
});

export const At320 = test("small", { play: fits });
export const At900 = test("tablet", { play: fits });
export const At1920 = test("desktop", { play: fits });

const parts = async (canvasElement) => {
  const page = canvasElement.querySelector("parts-page");
  await page.updateComplete;
  const named = (role, name) =>
    deepAll(page, `[role=${role}]`).find(
      (el) => el.getAttribute("aria-label") === name,
    );
  return { page, named };
};

export const Keyboard = test(
  "phone",
  inEnglish(async ({ canvasElement }) => {
    const { page, named } = await parts(canvasElement);
    const hall = named("switch", "Hall");
    const { width, height } = hall.getBoundingClientRect();
    expect([width, height]).toEqual([60, 48]);
    hall.focus();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(hall).toHaveAttribute("aria-checked", "true"));
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(hall).toHaveAttribute("aria-checked", "false"));

    const bar = named("slider", "Brightness 2");
    expect(bar.getBoundingClientRect().height).toBe(48);
    bar.focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await waitFor(() => expect(bar).toHaveAttribute("aria-valuenow", "59"));
    await userEvent.keyboard("{End}");
    await waitFor(() => expect(bar).toHaveAttribute("aria-valuetext", "100%"));
    const heating = named("slider", "Heating");
    heating.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() =>
      expect(heating).toHaveAttribute("aria-valuetext", "20.0 °C"),
    );

    // A row with a switch of its own: the name opens, the switch switches.
    const opened = [];
    page.addEventListener("opened", (e) => opened.push(e.detail));
    const name = deepAll(page, "li button:not([role])").find((b) =>
      deepText(b).includes("Living room"),
    );
    name.focus();
    await userEvent.keyboard("{Enter}");
    named("switch", "Living room").click();
    expect(opened).toEqual(["living"]);
    // Offline still opens, to get to the device.
    deepAll(page, "li button:not([role])")
      .find((b) => deepText(b).includes("Offline"))
      .click();
    expect(opened).toEqual(["living", "bedroom"]);
    // Offline: no switch and no value, only the word.
    expect(
      deepAll(page, "li").some(
        (li) =>
          deepText(li).includes("Offline") && li.querySelector("[role=switch]"),
      ),
    ).toBe(false);
  }),
);

export const Touch = test(
  "phone",
  inEnglish(async ({ canvasElement }) => {
    const { named } = await parts(canvasElement);
    const bar = named("slider", "Brightness 2");
    const box = bar.getBoundingClientRect();
    const at = (share, y = 10) => ({
      pointerId: 5,
      pointerType: "touch",
      clientX: box.left + box.width * share,
      clientY: box.top + y,
    });
    expect(getComputedStyle(bar).touchAction).toBe("pan-y");
    fireEvent.pointerDown(bar, at(0.5));
    fireEvent.pointerMove(bar, at(0.51, 60));
    fireEvent.pointerCancel(bar, at(0.51, 60));
    await new Promise((done) => {
      setTimeout(done, 250);
    });
    expect(bar).toHaveAttribute("aria-valuenow", "57");
    fireEvent.pointerDown(bar, at(0.2));
    fireEvent.pointerMove(bar, at(0.4, 14));
    fireEvent.pointerUp(bar, at(0.4, 14));
    await waitFor(() => expect(bar).toHaveAttribute("aria-valuenow", "77"));
  }),
);

/** The focused element, through the shadow roots, and the elements around it. */
const focusPath = () => {
  const path = [];
  let el = document.activeElement;
  while (el) {
    path.push(el);
    el = el.shadowRoot?.activeElement;
  }
  return path;
};

/** The window with the keys of a real keyboard: they go through the browser itself. */
export const WindowByKeyboard = test(
  "phone",
  inEnglish(async ({ canvasElement }) => {
    const { userEvent: real } = await import("vitest/browser");
    const { page } = await parts(canvasElement);
    const opener = page.shadowRoot.querySelector(
      '[data-window="With a slider"]',
    );
    opener.focus();
    await real.keyboard("{Enter}");
    let shown;
    await waitFor(() => {
      shown = document.querySelector("fibbers-window[open]");
      expect(shown).toBeTruthy();
      expect(focusPath()).toContain(shown);
    });
    const seen = new Set();
    for (let n = 0; n < 13; n += 1) {
      await real.keyboard("{Tab}");
      expect(focusPath()).toContain(shown);
      const at = focusPath().at(-1);
      seen.add(at.getAttribute("aria-label") ?? at.textContent.trim());
    }
    [
      "Close",
      "Brightness",
      "Floor lamp",
      "TV strip",
      "Desk",
      "Turn all off",
    ].forEach((name) => expect([...seen]).toContain(name));

    const bar = deepAll(shown, "[role=slider]")[0];
    bar.focus();
    await real.keyboard("{ArrowLeft}");
    await waitFor(() => expect(bar).toHaveAttribute("aria-valuenow", "79"));
    const lamp = deepAll(shown, "[role=switch]")[2];
    lamp.focus();
    await real.keyboard(" ");
    await waitFor(() => expect(lamp).toHaveAttribute("aria-checked", "true"));

    await real.keyboard("{Escape}");
    await waitFor(() => {
      expect(shown.open).toBe(false);
      expect(focusPath().at(-1)).toBe(opener);
    });
  }),
);

const wait = (ms) =>
  new Promise((done) => {
    setTimeout(done, ms);
  });

/** Plus and minus keep the focus at the ends; of a few buttons one is picked. */
export const StepperAndChoice = test(
  "phone",
  inEnglish(async ({ canvasElement }) => {
    const { page } = await parts(canvasElement);
    const named = (name) =>
      deepAll(page, "button").find(
        (b) => (b.getAttribute("aria-label") ?? deepText(b).trim()) === name,
      );
    const [less, more] = ["less", "more"].map((way) =>
      named(`Sunrise takes: ${way}`),
    );
    less.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(deepText(page)).toContain("15 min"));
    expect(less).toHaveAttribute("aria-disabled", "true");
    expect(document.activeElement.shadowRoot.activeElement).toBe(less);
    await userEvent.keyboard("{Enter}");
    expect(deepText(page)).toContain("15 min");
    more.click();
    await page.updateComplete;
    more.click();
    await waitFor(() => expect(deepText(page)).toContain("25 min"));
    expect(more).toHaveAttribute("aria-disabled", "true");

    expect(named("Every day")).toHaveAttribute("aria-pressed", "true");
    named("Weekend").click();
    await page.updateComplete;
    expect(named("Weekend")).toHaveAttribute("aria-pressed", "true");
    expect(named("Every day")).toHaveAttribute("aria-pressed", "false");
  }),
);

/** The row that says why there is nothing: for the eye, a screen reader and who set it up. */
export const Status = test(
  "phone",
  inEnglish(async ({ canvasElement }) => {
    const { page } = await parts(canvasElement);
    const said = (role) =>
      deepAll(page, `[role=${role}]`).map((el) =>
        deepText(el).replace(/\s+/g, " ").trim(),
      );
    expect(deepAll(page, "[aria-busy=true]").map((el) => el.role)).toEqual([
      "status",
    ]);
    expect(said("status")).toContain("Loading…");
    expect(said("status")).toContain(
      "No payments this pay period They show up the day after",
    );
    expect(said("alert")).toEqual([
      "Could not load the payments The last amounts are from 08:12 Try again",
      "Bedroom light.bedrom doesn't exist (option entity)",
    ]);
    let again = 0;
    page.addEventListener("again", () => {
      again += 1;
    });
    deepAll(page, "button")
      .find((b) => deepText(b).includes("Try again"))
      .click();
    expect(again).toBe(1);
  }),
);

/** A tap asks, a second one within four seconds does it. */
export const AskFirst = test(
  "phone",
  inEnglish(async ({ canvasElement }) => {
    const { page } = await parts(canvasElement);
    let off = 0;
    page.addEventListener("off", () => {
      off += 1;
    });
    const all = () =>
      deepAll(page, "button").find((b) => /everything off/i.test(deepText(b)));
    all().click();
    await waitFor(() => expect(deepText(all())).toContain("Tap again"));
    expect(deepText(all().querySelector("[role=status]"))).toContain("Tap");
    expect(off).toBe(0);
    all().click();
    await waitFor(() => expect(deepText(all())).not.toContain("Tap again"));
    expect(off).toBe(1);
    // Not in time: it asks again.
    all().click();
    await waitFor(() => expect(deepText(all())).toContain("Tap again"));
    await waitFor(() => expect(deepText(all())).not.toContain("Tap again"), {
      timeout: 4500,
    });
    all().click();
    await page.updateComplete;
    expect(off).toBe(1);
  }),
);

/** One that doesn't answer is busy, goes back by itself after five seconds and says so. */
export const NoAnswer = test(
  "phone",
  inEnglish(async ({ canvasElement }) => {
    const { page, named } = await parts(canvasElement);
    let asked = 0;
    page.addEventListener("asked", () => {
      asked += 1;
    });
    const dead = named("switch", "Doesn't answer");
    dead.click();
    await page.updateComplete;
    expect(dead).toHaveAttribute("aria-busy", "true");
    expect(dead).toHaveAttribute("aria-checked", "true");
    dead.click();
    expect(asked).toBe(1);
    await waitFor(() => expect(dead).not.toHaveAttribute("aria-busy"), {
      timeout: 6000,
    });
    expect(dead).toHaveAttribute("aria-checked", "false");
    const said = document.querySelector("#fibbers-toast").shadowRoot;
    expect(said.querySelector("[role=status]")).toHaveTextContent(
      "Doesn't answer didn't answer",
    );
  }),
);

const open = async (page, label) => {
  page.shadowRoot.querySelector(`[data-window="${label}"]`).click();
  await waitFor(() =>
    expect(document.querySelector("fibbers-window[open]")).toBeTruthy(),
  );
  const shown = document.querySelector("fibbers-window");
  await shown.updateComplete;
  await wait(320);
  return shown;
};

/** As high as its content up to 80% of the screen, and the page behind it stays where it is. */
const height = async ({ canvasElement }) => {
  const { page } = await parts(canvasElement);
  const labels = [...page.shadowRoot.querySelectorAll("[data-window]")].map(
    (b) => b.dataset.window,
  );
  const root = document.documentElement;
  const measure = async (label) => {
    const shown = await open(page, label);
    const panel = shown.shadowRoot.querySelector(".panel");
    const content = panel.querySelector(".content");
    expect(getComputedStyle(root).overflowY).toBe("hidden");
    const found = {
      share: panel.getBoundingClientRect().height / window.innerHeight,
      scrolls: content.scrollHeight > content.clientHeight + 1,
    };
    shown.close();
    await waitFor(() => expect(window.history.state?.fibWindow).not.toBe(true));
    await wait(320);
    return found;
  };
  const short = await measure(labels[0]);
  expect(short.scrolls).toBe(false);
  expect(short.share).toBeLessThan(0.5);
  const long = await measure(labels[1]);
  expect(long.scrolls).toBe(true);
  expect(long.share).toBeCloseTo(0.8, 2);
  expect(getComputedStyle(root).overflowY).not.toBe("hidden");
};
export const WindowHeight = test("phone", { play: height });
export const WindowHeightOnADesktop = test("desktop", { play: height });

/** The back button closes the window and leaves the page; closing it another way leaves no step. */
export const WindowAndTheBackButton = test("phone", {
  play: async ({ canvasElement }) => {
    const { page } = await parts(canvasElement);
    const [{ dataset }] = page.shadowRoot.querySelectorAll("[data-window]");
    const label = dataset.window;
    const before = [window.location.href, window.history.state?.fibWindow];
    const now = () => [window.location.href, window.history.state?.fibWindow];

    let shown = await open(page, label);
    window.history.back();
    await waitFor(() => expect(shown.open).toBe(false));
    expect(now()).toEqual(before);

    const steps = window.history.length;
    shown = await open(page, label);
    shown.close();
    await waitFor(() => expect(now()).toEqual(before));
    // Opened again before the step back is done: still open, and back still closes it.
    shown = await open(page, label);
    shown.close();
    await shown.updateComplete;
    shown = await open(page, label);
    await wait(200);
    expect(shown.open).toBe(true);
    window.history.back();
    await waitFor(() => expect(shown.open).toBe(false));
    expect(now()).toEqual(before);
    expect(window.history.length).toBe(steps);
  },
});

const panelOf = (shown) => shown.shadowRoot.querySelector(".panel");
const titles = (shown) =>
  deepAll(shown, "h2")
    .filter((h) => h.getClientRects().length)
    .map((h) => deepText(h).trim());
const buttonOf = (shown, name) =>
  deepAll(shown, "button")
    .filter((b) => b.getClientRects().length)
    .find((b) => (b.getAttribute("aria-label") ?? deepText(b).trim()) === name);

/** A window from a window: back, the arrow and Escape return to the same place in the first one. */
export const TwoLevels = test(
  "phone",
  inEnglish(async ({ canvasElement }) => {
    const { page } = await parts(canvasElement);
    const before = [window.location.href, window.history.state];
    const opener = page.shadowRoot.querySelector('[data-window="Long"]');
    opener.focus();
    const deeper = async () => {
      const shown = document.querySelector("fibbers-window");
      const list = shown.shadowRoot.querySelector(".content");
      list.scrollTop = 500;
      const place = list.scrollTop;
      expect(place).toBeGreaterThan(300);
      const line = buttonOf(shown, "Station 11");
      line.click();
      await waitFor(() => expect(titles(shown)).toEqual(["Station 11"]));
      expect(focusPath().at(-1)).toBe(panelOf(shown));
      const same = async () => {
        await waitFor(() => {
          expect(titles(shown)).toEqual(["18 radio stations"]);
          expect(focusPath().at(-1)).toBe(line);
        });
        expect(list.scrollTop).toBe(place);
        expect(shown.open).toBe(true);
      };
      return { shown, same };
    };
    const shown = await open(page, "Long");
    expect(buttonOf(shown, "Back")).toBeUndefined();

    let now = await deeper();
    window.history.back();
    await now.same();
    now = await deeper();
    buttonOf(shown, "Back").click();
    await now.same();
    await wait(100);
    now = await deeper();
    await userEvent.keyboard("{Escape}");
    await now.same();
    await wait(100);
    // From the first level back leaves the window, and nothing stays behind.
    window.history.back();
    await waitFor(() => expect(shown.open).toBe(false));
    expect([window.location.href, window.history.state]).toEqual(before);

    // The close button closes both levels in one go.
    await open(page, "Long");
    await deeper();
    buttonOf(shown, "Close").click();
    await waitFor(() => {
      expect(shown.open).toBe(false);
      expect([window.location.href, window.history.state]).toEqual(before);
    });
    expect(focusPath().at(-1)).toBe(opener);
  }),
);

/** To another page from a window: one step back returns to the page it was opened on. */
export const AnotherPageFromAWindow = test(
  "phone",
  inEnglish(async ({ canvasElement }) => {
    const { page } = await parts(canvasElement);
    const home = window.location.href;
    const there = async (shown) => {
      await waitFor(() => expect(window.location.hash).toBe("#plan"));
      await waitFor(() => expect(shown.open).toBe(false));
      expect(window.history.state).toBeNull();
      await wait(100);
      expect(window.location.hash).toBe("#plan");
      window.history.back();
      await waitFor(() => expect(window.location.href).toBe(home));
      expect(window.history.state?.fibWindow).toBeUndefined();
      await wait(100);
      expect(shown.open).toBe(false);
    };
    let shown = await open(page, "With a button");
    buttonOf(shown, "Open the plan").click();
    await there(shown);

    shown = await open(page, "With a button");
    deepAll(shown, "a")[0].click();
    await there(shown);

    // Two levels deep: the page takes the place of both.
    shown = await open(page, "Long");
    buttonOf(shown, "Station 1").click();
    await waitFor(() => expect(titles(shown)).toEqual(["Station 1"]));
    const link = document.createElement("a");
    link.href = `${window.location.pathname}${window.location.search}#plan`;
    shown.shadowRoot
      .querySelector(".level:not([hidden]) .content")
      .append(link);
    link.click();
    await there(shown);
    link.remove();
  }),
);
