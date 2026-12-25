import { expect, waitFor } from "storybook/test";

import { renderPage } from "../../src/home-pages.js";
import { deepAll, deepText } from "../../src/shows.js";

export default {
  title: "Pages/Home",
  parameters: { layout: "fullscreen" },
};

const page = (name) => ({ render: () => renderPage(name) });
const light = (name) => ({ ...page(name), globals: { theme: "light" } });

/** Who is home, what needs you, inside and outside, the rooms, what plays and the alarm. */
export const Home = page("home");
export const HomeLight = light("home");

/** Every room with its slider, and the moods. */
export const Lights = page("lights");
export const LightsLight = light("lights");

/** The speaker, the radio and what the televisions do. */
export const Music = page("music");
export const MusicLight = light("music");

/** The remote. */
export const TV = page("tv");
export const TVLight = light("tv");

/** Who is home, settings, sensors and what runs behind the scenes. */
export const More = {
  ...page("more"),
  // The alarm is off in this household: its row says so, not only the time.
  play: async ({ canvasElement }) => {
    await waitFor(() => {
      const row = deepAll(canvasElement, "button, a").find((el) =>
        deepText(el).includes("Alarm"),
      );
      const text = deepText(row).replace(/\s+/g, " ");
      expect(text).toContain("Off");
      expect(text).not.toContain("07:30");
    });
  },
};
export const MoreLight = light("more");
