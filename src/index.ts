/*!
 * Fibbers — entry point of the Home Assistant plugin. Every card registers itself (core/register.ts),
 * and the card picker shows them in the order they are loaded here.
 */
import "./shared/icon"; // registers <fib-icon>
import "./core/editor"; // registers <fibbers-form-editor> for getConfigElement()
import "./cards/layout/nav";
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
import "./cards/money/agreements";
import "./cards/money/expense";
import "./cards/money/accounts";
import "./cards/money/today";
import "./cards/money/finance-title";
import "./cards/money/week";
import "./cards/money/insights";
import "./cards/money/goal";
import "./cards/money/money-flow";
import "./cards/money/next-steps";
import "./cards/money/savings-circle";
import "./cards/money/move-next";
import "./cards/money/day-pace";
import "./cards/money/plan-links";
import "./cards/money/bills";
import "./cards/money/income";
import "./cards/money/transfer-plan";
import "./cards/money/what-if";
import "./cards/money/period-math";
import "./cards/money/month-strip";
import "./cards/money/month-summary";
import "./cards/money/standouts";
import "./cards/money/pay-period";
import "./cards/money/savings-growth";
import "./cards/money/category-trend";
import "./cards/money/category-list";
import "./cards/money/questions";
import "./cards/money/money-flow-list";
import "./cards/money/transactions";
import "./cards/money/bank-status";
import "./cards/money/dialogs/bills";
import "./cards/money/dialogs/category";
import "./cards/money/dialogs/change-category";
import "./cards/money/dialogs/coming-in";
import "./cards/money/dialogs/day";
import "./cards/money/dialogs/income";
import "./cards/money/dialogs/left";
import "./cards/money/dialogs/save-amount";
import "./cards/money/dialogs/savings";
import "./cards/money/dialogs/spend";
import "./cards/money/dialogs/month-table";
import "./cards/money/dialogs/payments";
import "./cards/money/dialogs/progress";
import "./cards/money/dialogs/why";
import { bar } from "./core/body-layer";
import { injectGlobalCss } from "./core/global-css";
import { nav, goBack, previous } from "./core/nav-stack";
import { T } from "./shared/tokens";
import { navigate } from "./shared/util";
import { dropOldSteps } from "./shared/window-steps";

const VERSION = __FIBBERS_VERSION__;

dropOldSteps();

/* exposed for the test harnesses and console debugging */
window.FIBBERS = {
  VERSION,
  nav,
  goBack,
  previous,
  navigate,
  tokens: T,
  injectGlobalCss,
  bar,
};

console.info(
  `%c FIBBERS %c v${VERSION} `,
  "color:#111516;background:#74B98A;font-weight:600;border-radius:3px 0 0 3px;padding:2px 4px",
  "color:#74B98A;background:#1D2426;border-radius:0 3px 3px 0;padding:2px 4px",
);
