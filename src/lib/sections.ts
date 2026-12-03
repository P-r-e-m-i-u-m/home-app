export type Section = {
  slug: string;
  title: string;
  description: string;
  icon: string;
};

export const SECTIONS: readonly Section[] = [
  { slug: "expenses", title: "Expenses", description: "Log and track spending", icon: "💸" },
  { slug: "inventory", title: "Inventory", description: "Food and home supplies", icon: "🧺" },
  { slug: "projects", title: "Projects", description: "Home design plans", icon: "📐" },
  { slug: "smart-home", title: "Smart Home", description: "Lights, boiler, cameras", icon: "💡" },
];

export function findSection(slug: string): Section | undefined {
  return SECTIONS.find((s) => s.slug === slug);
}
