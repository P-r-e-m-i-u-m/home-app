import type { Db } from "@/lib/db";
import { addExpense, deleteExpense, todayIso, validateExpense, type Category as ExpenseCategory } from "@/lib/expenses";
import {
  CATEGORIES,
  MAX_QUANTITY,
  buyLabel,
  buyQuantity,
  listItems,
  needsBuying,
  type Category,
  type Item,
  type StockState,
} from "@/lib/inventory";
import { listProjects, type Project, type ProjectItem } from "@/lib/projects";
import { round2 } from "@/lib/units";

/** Title of the section for items that have no store. */
export const NO_STORE = "בלי מקום";
/** The undo toast stays this long. */
export const UNDO_SECONDS = 10;
/** The server still accepts an undo a bit later than the toast, for slow phones. */
const UNDO_GRACE_MS = 30_000;

const UNDO = "shopping-undo";
const PROJECT_ITEMS = "project-items";
const INVENTORY = "inventory";

export type Line = {
  /** Unique in the list: "item:<id>" or "project:<id>". */
  key: string;
  kind: "item" | "project";
  id: string;
  /** "חלב ×2", "קמח 2 ק״ג". */
  label: string;
  note: string;
  /** First name, "" when unknown. */
  addedBy: string;
  checked: boolean;
  category?: Category;
};

export type CategoryBlock = { category: Category; lines: Line[] };
export type ProjectBlock = { projectId: string; name: string; lines: Line[] };

export type StoreSection = {
  /** "" for items without a store. */
  store: string;
  title: string;
  categories: CategoryBlock[];
  projects: ProjectBlock[];
  /** Every line of the section, in display order. */
  lines: Line[];
};

const byName = (a: Line, b: Line) => a.label.localeCompare(b.label, "he") || a.key.localeCompare(b.key);
/** Unticked first, ticked sink to the bottom; by name inside each. */
const byChecked = (a: Line, b: Line) => Number(a.checked) - Number(b.checked) || byName(a, b);

/** Same order the page shows: ticked lines at the bottom. Used again after a tap, before the server answers. */
export function sortLines(lines: readonly Line[]): Line[] {
  return [...lines].sort(byChecked);
}

function itemLine(item: Item): Line {
  return {
    key: `item:${item.id}`,
    kind: "item",
    id: item.id,
    label: buyLabel(item),
    note: item.note,
    addedBy: item.addedBy,
    checked: item.checked,
    category: item.category,
  };
}

function projectLine(item: ProjectItem): Line {
  return {
    key: `project:${item.id}`,
    kind: "project",
    id: item.id,
    label: item.text,
    note: "",
    addedBy: "",
    checked: item.checked ?? false,
  };
}

/**
 * The list: by store, then by category (supermarket order), then project sections.
 * Stores by name, "בלי מקום" last. Project items have no store yet, so they sit under "בלי מקום".
 */
export function buildSections(
  items: readonly Item[],
  projects: readonly Project[],
  projectItems: readonly ProjectItem[],
): StoreSection[] {
  const stores = new Map<string, { items: Item[]; project: ProjectItem[] }>();
  const slot = (store: string) => {
    let s = stores.get(store);
    if (!s) stores.set(store, (s = { items: [], project: [] }));
    return s;
  };
  for (const i of items.filter(needsBuying)) slot(i.store.trim()).items.push(i);
  const open = projectItems.filter((i) => i.kind === "buy" && !i.done && projects.some((p) => p.id === i.projectId));
  for (const i of open) slot("").project.push(i);

  return [...stores.entries()]
    .sort(([a], [b]) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b, "he")))
    .map(([store, s]) => {
      const categories = CATEGORIES.map((category) => ({
        category,
        lines: s.items.filter((i) => i.category === category).map(itemLine).sort(byChecked),
      })).filter((b) => b.lines.length > 0);
      const projectBlocks = projects
        .filter((p) => s.project.some((i) => i.projectId === p.id))
        .sort((a, b) => a.name.localeCompare(b.name, "he"))
        .map((p) => ({
          projectId: p.id,
          name: p.name,
          lines: s.project.filter((i) => i.projectId === p.id).map(projectLine).sort(byChecked),
        }));
      return {
        store,
        title: store || NO_STORE,
        categories,
        projects: projectBlocks,
        lines: [...categories.flatMap((b) => b.lines), ...projectBlocks.flatMap((b) => b.lines)],
      };
    });
}

export async function loadSections(db: Db): Promise<StoreSection[]> {
  const [items, projects, projectItems] = await Promise.all([
    listItems(db),
    listProjects(db),
    db.repo<ProjectItem>(PROJECT_ITEMS).list(),
  ]);
  return buildSections(items, projects, projectItems);
}

/** "הוסיף: דנה" under the name; empty when we do not know. */
export function addedByText(line: Pick<Line, "addedBy">): string {
  return line.addedBy ? `הוסיף: ${line.addedBy}` : "";
}

/** Small line under the name: note, who added. */
export function lineSub(line: Pick<Line, "note" | "addedBy">): string {
  return [line.note, addedByText(line)].filter(Boolean).join(" · ");
}

/** "1 מתוך 4 בעגלה", for the section header. */
export function progressText(lines: readonly Pick<Line, "checked">[]): string {
  return `${lines.filter((l) => l.checked).length} מתוך ${lines.length} בעגלה`;
}

/** The sheet's first line: "3 פריטים חוזרים למלאי" plus the project items that are marked as bought. */
export function finishSummary(lines: readonly Pick<Line, "kind" | "checked">[]): string {
  const ticked = lines.filter((l) => l.checked);
  const stock = ticked.filter((l) => l.kind === "item").length;
  const project = ticked.length - stock;
  const parts: string[] = [];
  if (stock === 1) parts.push("פריט אחד חוזר למלאי");
  else if (stock > 1) parts.push(`${stock} פריטים חוזרים למלאי`);
  if (project === 1) parts.push("פריט אחד של פרויקט יסומן כנקנה");
  else if (project > 1) parts.push(`${project} פריטים של פרויקט יסומנו כנקנו`);
  return parts.join(" · ");
}

/** Plain text for copying: store, then category, then project. Empty string when nothing is on the list. */
export function shoppingText(sections: readonly StoreSection[]): string {
  if (sections.length === 0) return "";
  const out = ["רשימת קניות"];
  const line = (l: Line) => `- ${[l.label, l.note].filter(Boolean).join(" · ")}`;
  for (const s of sections) {
    out.push("", `${s.title}:`);
    for (const c of s.categories) out.push(c.category, ...c.lines.map(line));
    for (const p of s.projects) out.push(`פרויקט: ${p.name}`, ...p.lines.map(line));
  }
  return out.join("\n");
}

/** Tick or untick a line. Both phones see it. Ignores lines that are no longer on the list. */
export async function setChecked(db: Db, kind: Line["kind"], id: string, checked: boolean): Promise<void> {
  if (kind === "item") {
    await db.repo<Item>(INVENTORY).mutate(id, () => ({ checked }));
  } else {
    await db.repo<ProjectItem>(PROJECT_ITEMS).mutate(id, () => ({ checked }));
  }
}

/** Expense category for a section: only project items means a hardware run ("בית"), else groceries. */
export function sectionCategory(lines: readonly Pick<Line, "kind">[]): ExpenseCategory {
  return lines.length > 0 && lines.every((l) => l.kind === "project") ? "בית" : "מכולת";
}

/** Expense note: "קניות: שופרסל · 3 פריטים", or "קניות: 3 פריטים" without a store. */
export function expenseNote(store: string, count: number): string {
  const n = count === 1 ? "פריט אחד" : `${count} פריטים`;
  return store ? `קניות: ${store} · ${n}` : `קניות: ${n}`;
}

type ItemBefore = { amount: number; state: StockState; needNow: boolean; checked: boolean };
type ProjectBefore = { done: boolean; checked: boolean };
type UndoEntry = { kind: "item"; id: string; before: ItemBefore } | { kind: "project"; id: string; before: ProjectBefore };
type UndoDoc = { id: string; entries: UndoEntry[]; expenseId: string; createdAt: string };

/** Counted item bought: amount goes up by what we bought (so at least up to want). Not counted: back to יש. */
export function restocked(item: Item): Pick<Item, "amount" | "state" | "needNow" | "checked"> {
  const amount = item.counted ? round2(Math.min(MAX_QUANTITY, item.amount + buyQuantity(item))) : item.amount;
  return { amount, state: item.counted ? item.state : "have", needNow: false, checked: false };
}

export type FinishResult =
  | { ok: true; undoId: string; count: number }
  | { ok: false; error: string };

export const FINISH_ERRORS = {
  empty: "לא סימנו שום דבר בעגלה",
  amount: "צריך סכום גדול מאפס, עד שתי ספרות אחרי הנקודה",
} as const;

/**
 * "סיימנו קניות" for one store section: ticked items go back to stock, ticked project items are bought,
 * and one expense is logged when a sum was typed. Unticked lines stay. Returns an id for the undo.
 */
export async function finishShopping(
  db: Db,
  input: { store: string; total: string; paidBy: string },
  now: Date = new Date(),
): Promise<FinishResult> {
  const all = await listItems(db);
  const section = (await loadSections(db)).find((s) => s.store === input.store.trim());
  const ticked = section?.lines.filter((l) => l.checked) ?? [];
  if (!section || ticked.length === 0) return { ok: false, error: FINISH_ERRORS.empty };

  const totalText = input.total.trim();
  const createdAt = now.toISOString();
  // Check the sum first: a typo must not change the stock.
  if (totalText !== "" && !validateExpense({ amount: totalText, category: "מכולת" }, now).ok) return { ok: false, error: FINISH_ERRORS.amount };

  const inventory = db.repo<Item>(INVENTORY);
  const projectItems = db.repo<ProjectItem>(PROJECT_ITEMS);
  const entries: UndoEntry[] = [];
  const keys = new Set(ticked.map((l) => l.key));
  for (const item of all.filter((i) => keys.has(`item:${i.id}`))) {
    const { amount, state, needNow, checked } = item;
    entries.push({ kind: "item", id: item.id, before: { amount, state, needNow, checked } });
    await inventory.update(item.id, restocked(item));
  }
  for (const item of (await projectItems.list()).filter((i) => keys.has(`project:${i.id}`))) {
    entries.push({ kind: "project", id: item.id, before: { done: item.done, checked: true } });
    await projectItems.update(item.id, { done: true, checked: false });
  }

  let expenseId = "";
  if (totalText !== "") {
    const result = await addExpense(
      db,
      input.paidBy,
      { amount: totalText, category: sectionCategory(ticked), note: expenseNote(section.store, entries.length), date: todayIso(now) },
      now,
    );
    // The sum and the note were checked above, so this cannot fail.
    expenseId = (result as { expense: { id: string } }).expense.id;
  }
  const undo = await db.repo<UndoDoc>(UNDO).create({ entries, expenseId, createdAt });
  return { ok: true, undoId: undo.id, count: entries.length };
}

/** Put everything back as it was and delete the expense. Only for a short time after saving. */
export async function undoShopping(db: Db, undoId: string, now: Date = new Date()): Promise<boolean> {
  const repo = db.repo<UndoDoc>(UNDO);
  const doc = await repo.get(undoId);
  if (!doc) return false;
  await repo.delete(undoId);
  if (now.getTime() - Date.parse(doc.createdAt) > (UNDO_SECONDS * 1000 + UNDO_GRACE_MS)) return false;
  const inventory = db.repo<Item>(INVENTORY);
  const projectItems = db.repo<ProjectItem>(PROJECT_ITEMS);
  for (const e of doc.entries) {
    if (e.kind === "item") {
      if (await inventory.get(e.id)) await inventory.update(e.id, e.before);
    } else if (await projectItems.get(e.id)) await projectItems.update(e.id, e.before);
  }
  if (doc.expenseId) await deleteExpense(db, doc.expenseId);
  return true;
}
