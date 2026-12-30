/* A number that can be set: from a helper, a device or a thermostat. */
import type { ReactiveControllerHost, TemplateResult } from "lit";

import { SlideBar } from "@/foundation/slider";
import { stepper } from "@/foundation/stepper";
import type { HassEntity, HomeAssistant } from "@/types/home-assistant";

import { boundsOf, decimalsOf, isClimate, next, withUnit } from "./number-math";

/** A number of a card: its value, also while it's on its way to Home Assistant. */
export class NumberOf {
  readonly bar: SlideBar;

  constructor(
    private _host: ReactiveControllerHost & { hass?: HomeAssistant },
    private _entity: () => { entity: string; step?: number; unit?: string },
  ) {
    this.bar = new SlideBar(_host, {
      range: () => boundsOf(this._st, _entity().step),
      current: () => {
        const n = Number(
          isClimate(_entity().entity)
            ? this._st?.attributes.temperature
            : this._st?.state,
        );
        return Number.isFinite(n) ? n : this.bar.range.min;
      },
      commit: (value) => this._send(value),
    });
  }

  private get _st(): HassEntity | undefined {
    return this._host.hass?.states[this._entity().entity];
  }

  get text(): string {
    const { entity, unit } = this._entity();
    const { value, range } = this.bar;
    if (isClimate(entity)) return withUnit(this._host.hass, value, "°");
    return withUnit(
      this._host.hass,
      value,
      unit ?? this._st?.attributes.unit_of_measurement,
      decimalsOf(range.step),
    );
  }

  /** Minus, the value, plus. */
  stepper(name: string): TemplateResult {
    const { value, range } = this.bar;
    // The value of now: a second tap can come before the card is drawn again.
    const go = (way: 1 | -1) => () =>
      this.bar.set(next(this.bar.value, way, range));
    return stepper(this._host.hass, {
      name,
      text: this.text,
      less: go(-1),
      more: go(1),
      atMin: value <= range.min,
      atMax: value >= range.max,
    });
  }

  private _send(value: number): Promise<unknown> | undefined {
    const { entity } = this._entity();
    const [domain] = entity.split(".");
    return this._host.hass?.callService(
      domain,
      isClimate(entity) ? "set_temperature" : "set_value",
      {
        entity_id: entity,
        [isClimate(entity) ? "temperature" : "value"]: value,
      },
    );
  }
}
