import { renderPage } from "../../src/home-pages.js";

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
export const More = page("more");
export const MoreLight = light("more");
