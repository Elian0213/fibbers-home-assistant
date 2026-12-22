/* The finance pages on a phone and a wide screen, in both languages: the
 * spacing, the edges and the sizes (src/layout-check.js). */
import { renderPage } from "../../src/finance-pages.js";
import { tidy } from "../../src/layout-check.js";

const size = (width, height) => ({
  name: `${width} px`,
  styles: { width: `${width}px`, height: `${height}px` },
});

export default {
  title: "Pages/Finance layout",
  parameters: {
    layout: "fullscreen",
    viewport: {
      options: { phone: size(390, 844), desktop: size(1920, 1080) },
    },
  },
};

const check = (page, viewport, language) => ({
  render: () => renderPage(page),
  globals: { viewport: { value: viewport }, language },
  play: tidy,
});

export const TodayPhone = check("today", "phone", "en");
export const TodayPhoneDutch = check("today", "phone", "nl");
export const TodayDesktop = check("today", "desktop", "en");
export const TodayDesktopDutch = check("today", "desktop", "nl");

export const PlanPhone = check("plan", "phone", "en");
export const PlanPhoneDutch = check("plan", "phone", "nl");
export const PlanDesktop = check("plan", "desktop", "en");
export const PlanDesktopDutch = check("plan", "desktop", "nl");

export const PastPhone = check("past", "phone", "en");
export const PastPhoneDutch = check("past", "phone", "nl");
export const PastDesktop = check("past", "desktop", "en");
export const PastDesktopDutch = check("past", "desktop", "nl");

export const AccountsPhone = check("accounts", "phone", "en");
export const AccountsPhoneDutch = check("accounts", "phone", "nl");
export const AccountsDesktop = check("accounts", "desktop", "en");
export const AccountsDesktopDutch = check("accounts", "desktop", "nl");
