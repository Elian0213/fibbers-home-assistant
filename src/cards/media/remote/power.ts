/* Runs the steps of a power press (device.ts decides which) in order. */
import { runAction } from "@shared/actions";
import type { HomeAssistant } from "@/types/home-assistant";

import type { PowerStep } from "./device";

// Resolve once `entity` reports `on` (Home Assistant reconnected to the Apple TV),
// reject after `timeoutMs`. hass pushes land on host.hass, so a short poll is enough.
function waitForOn(
  host: { hass?: HomeAssistant },
  entity: string,
  timeoutMs: number,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const check = (): void => {
      if (host.hass?.states[entity]?.state === "on") resolve();
      else if (Date.now() >= deadline)
        reject(new Error(`${entity} did not reconnect`));
      else setTimeout(check, 250);
    };
    check();
  });
}

/**
 * Run `steps` one after the other; `fail` gets the error and what was running.
 * @param host — the card: its live `hass`, and the element an action fires from
 * @param steps — the plan of `powerPlan`
 * @param fail — called once, when a step rejects
 */
export async function runPowerSteps(
  host: HTMLElement & { hass?: HomeAssistant },
  steps: PowerStep[],
  fail: (e: unknown, label: string) => void,
): Promise<void> {
  let label = "power";
  try {
    // Sequential on purpose: a wake must reconnect before it can turn_on.
    for (const s of steps) {
      if (s.kind === "call") {
        label = `${s.domain}.${s.service}`;
        // eslint-disable-next-line no-await-in-loop -- each step depends on the last
        await host.hass!.callService(s.domain, s.service, {
          entity_id: s.entity,
        });
      } else if (s.kind === "wait_on") {
        label = `${s.entity} reconnect`;
        // eslint-disable-next-line no-await-in-loop -- see above
        await waitForOn(host, s.entity, s.timeoutMs);
      } else if (s.kind === "action") {
        label = "power action";
        runAction(s.action, host.hass, host);
      }
    }
  } catch (e) {
    fail(e, label);
  }
}
