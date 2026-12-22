import { story } from "../src/story.js";

export default {
  title: "Cards/Finance",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Money agreements and logging an expense by hand. Every figure comes from the helpers and sensors in packages/finance.yaml; the demo uses made-up round numbers.",
      },
    },
  },
};

/** One row per agreement type: a cap, a counter at its maximum, a counter
 * over it, the 48-hour waiting list, a rule and an open task. */
export const Agreements = story({
  type: "custom:fibbers-agreements",
  rows: [
    { type: "cap", name: "Uitjes", category: "uitjes" },
    {
      type: "counter",
      name: "Karaoke-avond, 1× per maand",
      entity: "counter.karaoke_avonden",
      max: 1,
    },
    {
      type: "counter",
      name: "Donuts, 2 per week",
      entity: "counter.donuts",
      max: 2,
    },
    {
      type: "waitlist",
      name: "Online aankopen wachten 48 uur",
      entity: "input_text.wachtlijst",
      hours: 48,
    },
    {
      type: "rule",
      name: "Geen nieuwe kamerplanten",
      category: "eenmalig",
    },
    {
      type: "task",
      name: "Oude racefiets verkopen",
      entity: "input_boolean.racefiets_verkocht",
    },
  ],
});

/** The expense button; it opens the keypad sheet. */
export const Expense = story({ type: "custom:fibbers-expense" });

/** The keypad sheet on its own. */
export const ExpenseSheet = story({ type: "custom:fibbers-expense-sheet" });
