/*!
 * Fibbers — entry point of the Home Assistant plugin. Every card registers itself (core/register.ts),
 * and the card picker shows them in the order they are loaded here.
 */
import "./shared/icon"; // registers <fib-icon>
import "./core/editor"; // registers <fibbers-form-editor> for getConfigElement()
import "./cards/layout/nav";
import "./cards/home/title";
import "./cards/home/buttons";
import "./cards/home/list";
import "./cards/home/value";
import "./cards/layout/back";
import "./cards/layout/sheet";
import "./cards/layout/collapse";
import "./cards/layout/section";
import "./cards/layout/room";
import "./cards/lights/light-group";
import "./cards/lights/light-row";
import "./cards/lights/light-detail";
import "./cards/sensors/alert";
import "./cards/inputs/chips";
import "./cards/inputs/scene";
import "./cards/sensors/stat";
import "./cards/sensors/graph";
import "./cards/sensors/entities";
import "./cards/sensors/rows";
import "./cards/sensors/presence";
import "./cards/sensors/backup";
import "./cards/sensors/weather";
import "./cards/media/media";
import "./cards/sensors/sysmon";
import "./cards/inputs/scheduler";
import "./cards/media/remote";
import "./cards/climate/climate";
import "./cards/inputs/number";
import "./cards/inputs/select";
import "./cards/inputs/toggle";
import "./cards/inputs/master";
import "./cards/inputs/datetime";
import "./cards/inputs/alarm";
import "./cards/layout/greeting";
import "./cards/finance/accounts";
import "./cards/finance/today";
import "./cards/finance/finance-title";
import "./cards/finance/week";
import "./cards/finance/insights";
import "./cards/finance/goal";
import "./cards/finance/money-flow";
import "./cards/finance/savings-circle";
import "./cards/finance/move-next";
import "./cards/finance/day-pace";
import "./cards/finance/plan-links";
import "./cards/finance/pay-period";
import "./cards/finance/savings-growth";
import "./cards/finance/category-trend";
import "./cards/finance/questions";
import "./cards/finance/money-flow-list";
import "./cards/finance/bank-status";
import "./cards/finance/windows/bills";
import "./cards/finance/windows/category";
import "./cards/finance/windows/change-category";
import "./cards/finance/windows/coming-in";
import "./cards/finance/windows/day";
import "./cards/finance/windows/income";
import "./cards/finance/windows/save-amount";
import "./cards/finance/windows/savings";
import "./cards/finance/windows/spend";
import "./cards/finance/windows/month-table";
import "./cards/finance/windows/payments";
import "./cards/finance/windows/progress";
import "./cards/finance/windows/why";
import { nav } from "./core/nav-stack";
import { navigate } from "./shared/util";
import { addFonts } from "./core/fonts";
import { dropOldSteps } from "./core/window-steps";
import { T } from "./generated/tokens.gen.js";

const VERSION = __FIBBERS_VERSION__;

dropOldSteps();
addFonts();

/* exposed for the test harnesses and console debugging */
window.FIBBERS = { VERSION, nav, navigate };

console.info(
  `%c FIBBERS %c v${VERSION} `,
  `color:${T.bg};background:${T.mint};font-weight:600;border-radius:3px 0 0 3px;padding:2px 4px`,
  `color:${T.mint};background:${T.card};border-radius:0 3px 3px 0;padding:2px 4px`,
);
