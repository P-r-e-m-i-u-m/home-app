export type Section = {
  slug: string;
  title: string;
  /** The room this section lives in on the floor plan. */
  room: string;
  /** One line: what you'll do here. */
  purpose: string;
  /** Paint color token for the room. */
  paint: "ochre" | "sage" | "sky" | "rose";
};

export const SECTIONS: readonly Section[] = [
  {
    slug: "expenses",
    title: "Expenses",
    room: "Office",
    purpose: "Log what you spend in a few taps and see where it goes.",
    paint: "ochre",
  },
  {
    slug: "inventory",
    title: "Inventory",
    room: "Pantry",
    purpose: "Know what's at home, what's running low and where to buy it.",
    paint: "sage",
  },
  {
    slug: "projects",
    title: "Projects",
    room: "Studio",
    purpose: "Plan home projects: to-dos, things to buy and photo references.",
    paint: "sky",
  },
  {
    slug: "smart-home",
    title: "Smart home",
    room: "Living room",
    purpose: "Control the lights and the boiler from one place.",
    paint: "rose",
  },
];

export function findSection(slug: string): Section | undefined {
  return SECTIONS.find((s) => s.slug === slug);
}
