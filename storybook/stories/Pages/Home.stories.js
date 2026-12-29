import { expect, waitFor } from "storybook/test";

import { renderPage } from "../../src/home-pages.js";
import { deepAll, deepText } from "../../src/shows.js";
import { inEnglish } from "../../src/story.js";

export default {
  title: "Pages/Home",
  parameters: { layout: "fullscreen" },
};

const page = (name) => ({ render: () => renderPage(name) });

// How far each of these headings is under the card above it, in its own section.
const above = (canvasElement, ...labels) =>
  labels.map((label) => {
    const heading = deepAll(canvasElement, "fibbers-title").find(
      (el) => deepText(el).trim() === label,
    );
    const [words] = deepAll(heading, "h2");
    return Math.round(
      words.getBoundingClientRect().top -
        heading.previousElementSibling.getBoundingClientRect().bottom,
    );
  });
/** Who is home, what needs you, inside and outside, the rooms, what plays and the alarm. */
export const Home = page("home");
/** All lights, every room, and the moods. */
export const Lights = page("lights");
/** The speaker, the radio and what the televisions do. */
export const Music = {
  ...page("music"),
  // A heading in the middle of a section is as far from the card above as a new section is.
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(above(canvasElement, "Television")).toEqual([24]),
    );
  },
};
/** The remote. */
export const TV = page("tv");
/** Who is home, the settings, and the house. */
export const More = {
  ...page("more"),
  // The alarm is off in this household: its row says so, not only the time.
  ...inEnglish(async ({ canvasElement }) => {
    await waitFor(() =>
      expect(deepText(canvasElement).replace(/\s+/g, " ")).toContain(
        "Alarm Off, 07:30 every day",
      ),
    );
  }),
};

const has = (name, ...texts) => ({
  ...page(name),
  play: async ({ canvasElement }) => {
    await waitFor(() => {
      const text = deepText(canvasElement).replace(/\s+/g, " ");
      texts.forEach((t) => expect(text).toContain(t));
    });
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      window.innerWidth,
    );
  },
});

/** The alarm: when, the light, the radio, the lamps, and trying it. */
export const Alarm = has(
  "alarm",
  "07:30",
  "Workdays",
  "Sunrise takes",
  "Station Radio Two",
  "Lamps that join in",
  "Try it",
);
/** The light in the kitchen: by day and at night as two tabs, and when it turns on. */
export const Kitchen = has(
  "kitchen",
  "By day",
  "07:00",
  "Cool white",
  "Darker than",
  "Below this line the light may turn on",
  "Test the light",
);
/** What needs you first, then the server, the backup, the batteries and the network. */
export const System = has(
  "system",
  "Needs you",
  "Dimmer switch",
  "Processor",
  "Backup",
  "Hall switch 92%",
  "Mbit/s",
);
