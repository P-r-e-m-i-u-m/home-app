import { beforeEach, describe, expect, it } from "vitest";
import { getDb, resetDb } from "@/lib/db";
import { addItem, getItem, type Item } from "@/lib/inventory";
import { addProject, addProjectItem, listProjectItems } from "@/lib/projects";
import { listMonthExpenses } from "@/lib/expenses";
import {
  addedByText,
  buildSections,
  expenseNote,
  finishShopping,
  finishSummary,
  lineSub,
  loadSections,
  progressText,
  restocked,
  sectionCategory,
  setChecked,
  shoppingText,
  sortLines,
  undoShopping,
  type Line,
} from "./shopping";

beforeEach(() => {
  process.env.DATA_BACKEND = "memory";
  resetDb();
});

const now = new Date("2026-12-04T08:00:00Z");
const item = (id: string, o: Partial<Item> = {}): Item => ({
  id,
  name: id,
  place: "מקרר",
  category: "מוצרי חלב וביצים",
  amount: 0,
  unit: "יח׳",
  want: 1,
  counted: true,
  state: "have",
  needNow: false,
  hiddenUntil: null,
  store: "",
  note: "",
  checked: false,
  addedBy: "",
  price: null,
  createdAt: "x",
  ...o,
});

async function seed() {
  const db = getDb();
  const add = async (name: string, extra: Record<string, string> = {}, patch: Partial<Item> = {}) => {
    const r = await addItem(db, { name, place: "מקרר", category: "מוצרי חלב וביצים", amount: "0", want: "2", ...extra }, now, "דנה");
    const id = (r as { item: Item }).item.id;
    if (Object.keys(patch).length) await db.repo<Item>("inventory").update(id, patch);
    return id;
  };
  return { db, add };
}

describe("buildSections", () => {
  const p1 = { id: "p1", name: "מדף", status: "בעבודה" as const, note: "", createdAt: "x" };
  const pi = (id: string, o = {}) => ({ id, projectId: "p1", kind: "buy" as const, text: id, price: null, done: false, createdAt: id, ...o });

  it("groups by store, then category, then project; no store last", () => {
    const items = [
      item("חלב", { store: "שופרסל" }),
      item("סבון", { store: "שופרסל", category: "ניקיון", note: "ריחני" }),
      item("תפוח", { category: "פירות וירקות" }),
      item("אורז", { store: "אושר עד", checked: true }),
      item("מלא", { amount: 5 }),
    ];
    const sections = buildSections(items, [p1], [pi("ברגים"), pi("בוצע", { done: true }), pi("משימה", { kind: "task" }), pi("יתום", { projectId: "gone" })]);
    expect(sections.map((s) => s.title)).toEqual(["אושר עד", "שופרסל", "בלי מקום"]);
    expect(sections[1].categories.map((c) => c.category)).toEqual(["מוצרי חלב וביצים", "ניקיון"]);
    expect(sections[1].categories[1].lines[0]).toMatchObject({ label: "סבון", note: "ריחני", kind: "item" });
    const none = sections[2];
    expect(none.categories.map((c) => c.category)).toEqual(["פירות וירקות"]);
    expect(none.projects).toEqual([{ projectId: "p1", name: "מדף", lines: [expect.objectContaining({ label: "ברגים", kind: "project", checked: false })] }]);
    expect(none.lines.map((l) => l.key)).toEqual(["item:תפוח", "project:ברגים"]);
  });

  it("puts ticked lines at the bottom and sorts projects by name", () => {
    const items = [item("א", { checked: true }), item("ב"), item("ג")];
    const [s] = buildSections(items, [p1, { ...p1, id: "p0", name: "חדר" }], [pi("x", { checked: true }), pi("y"), pi("z", { projectId: "p0" })]);
    expect(s.categories[0].lines.map((l) => l.label)).toEqual(["ב", "ג", "א"]);
    expect(s.projects.map((p) => p.name)).toEqual(["חדר", "מדף"]);
    expect(s.projects[1].lines.map((l) => l.label)).toEqual(["y", "x"]);
    expect(sortLines([{ ...s.lines[0], checked: true }, s.lines[1]]).map((l) => l.checked)).toEqual([false, true]);
  });

  it("sorts equal names by key and handles two stores with names", () => {
    const [s] = buildSections([item("a"), item("a", { id: "b" })], [], []);
    expect(s.lines.map((l) => l.key)).toEqual(["item:a", "item:b"]);
    expect(buildSections([item("a", { store: "ב" }), item("b", { store: "א" }), item("c", { store: " " })], [], []).map((x) => x.title)).toEqual(["א", "ב", "בלי מקום"]);
    expect(buildSections([item("c"), item("a", { store: "ב" })], [], []).map((x) => x.title)).toEqual(["ב", "בלי מקום"]);
    expect(buildSections([], [], [])).toEqual([]);
  });
});

describe("text helpers", () => {
  const l = (o: Partial<Line> = {}): Line => ({ key: "item:1", kind: "item", id: "1", label: "חלב", note: "", addedBy: "", checked: false, ...o });
  it("added by and sub line", () => {
    expect(addedByText(l())).toBe("");
    expect(addedByText(l({ addedBy: "דנה" }))).toBe("הוסיף: דנה");
    expect(lineSub(l({ note: "3%", addedBy: "דנה" }))).toBe("3% · הוסיף: דנה");
    expect(lineSub(l())).toBe("");
  });
  it("progress", () => {
    expect(progressText([{ checked: true }, { checked: false }])).toBe("1 מתוך 2 בעגלה");
  });
  it("finish summary", () => {
    const t = (kind: "item" | "project") => ({ kind, checked: true });
    expect(finishSummary([t("item")])).toBe("פריט אחד חוזר למלאי");
    expect(finishSummary([t("item"), t("item"), t("project")])).toBe("2 פריטים חוזרים למלאי · פריט אחד של פרויקט יסומן כנקנה");
    expect(finishSummary([t("project"), t("project"), { kind: "item", checked: false }])).toBe("2 פריטים של פרויקט יסומנו כנקנו");
    expect(finishSummary([])).toBe("");
  });
  it("expense note and category", () => {
    expect(expenseNote("שופרסל", 3)).toBe("קניות: שופרסל · 3 פריטים");
    expect(expenseNote("", 1)).toBe("קניות: פריט אחד");
    expect(sectionCategory([{ kind: "project" }])).toBe("בית");
    expect(sectionCategory([{ kind: "project" }, { kind: "item" }])).toBe("מכולת");
    expect(sectionCategory([])).toBe("מכולת");
  });
  it("copy text", () => {
    expect(shoppingText([])).toBe("");
    const p = { id: "p1", name: "מדף", status: "בעבודה" as const, note: "", createdAt: "x" };
    const sections = buildSections(
      [item("חלב", { store: "שופרסל", want: 2, note: "3%" }), item("תפוח", { category: "פירות וירקות" })],
      [p],
      [{ id: "i", projectId: "p1", kind: "buy", text: "ברגים", price: null, done: false, createdAt: "x" }],
    );
    expect(shoppingText(sections)).toBe(
      "רשימת קניות\n\nשופרסל:\nמוצרי חלב וביצים\n- חלב ×2 · 3%\n\nבלי מקום:\nפירות וירקות\n- תפוח\nפרויקט: מדף\n- ברגים",
    );
  });
  it("restocked", () => {
    expect(restocked(item("a", { amount: 0, want: 3, needNow: true }))).toEqual({ amount: 3, state: "have", needNow: false, checked: false });
    expect(restocked(item("a", { amount: 5, want: 1, needNow: true })).amount).toBe(6);
    expect(restocked(item("a", { amount: 9999, want: 99999, needNow: true })).amount).toBe(9999);
    expect(restocked(item("a", { counted: false, state: "out", amount: 0 }))).toEqual({ amount: 0, state: "have", needNow: false, checked: false });
  });
});

describe("shopping flow", () => {
  it("ticks lines, shared through the db", async () => {
    const { db, add } = await seed();
    const id = await add("חלב");
    const project = await addProject(db, { name: "מדף", status: "בעבודה" }, now);
    const pid = (project as { project: { id: string } }).project.id;
    const pr = await addProjectItem(db, pid, "buy", { text: "ברגים" }, now);
    const prid = (pr as { item: { id: string } }).item.id;
    await setChecked(db, "item", id, true);
    await setChecked(db, "project", prid, true);
    const [s] = await loadSections(db);
    expect(s.lines.filter((l) => l.checked).map((l) => l.kind).sort()).toEqual(["item", "project"]);
    await setChecked(db, "item", id, false);
    expect((await getItem(db, id))?.checked).toBe(false);
  });

  it("finish restocks, buys project items, logs one expense, keeps unticked; undo reverts", async () => {
    const { db, add } = await seed();
    const milk = await add("חלב", { store: "שופרסל" }, { checked: true, needNow: true });
    const salt = await add("מלח", { store: "שופרסל", counted: "no" }, { checked: true, state: "out" });
    const eggs = await add("ביצים", { store: "שופרסל" }, { checked: false });
    const pid = ((await addProject(db, { name: "מדף", status: "בעבודה" }, now)) as { project: { id: string } }).project.id;
    const piId = ((await addProjectItem(db, pid, "buy", { text: "ברגים" }, now)) as { item: { id: string } }).item.id;
    await setChecked(db, "project", piId, true);

    const r = await finishShopping(db, { store: "שופרסל", total: "87,50", paidBy: "a@b.c" }, now);
    expect(r).toMatchObject({ ok: true, count: 2 });
    expect(await getItem(db, milk)).toMatchObject({ amount: 2, needNow: false, checked: false });
    expect(await getItem(db, salt)).toMatchObject({ state: "have", checked: false });
    expect(await getItem(db, eggs)).toMatchObject({ amount: 0 });
    const expenses = await listMonthExpenses(db, "2026-12");
    expect(expenses).toEqual([expect.objectContaining({ amount: 8750, category: "מכולת", note: "קניות: שופרסל · 2 פריטים", date: "2026-12-04", paidBy: "a@b.c" })]);
    expect((await loadSections(db)).flatMap((s) => s.lines.map((l) => l.id)).sort()).toEqual([eggs, piId].sort());

    // Project item in the no-store section: bought, category בית, no sum = no expense.
    const r2 = await finishShopping(db, { store: "", total: "", paidBy: "a@b.c" }, now);
    expect(r2).toMatchObject({ ok: true, count: 1 });
    expect((await listProjectItems(db, pid))[0]).toMatchObject({ done: true, checked: false });
    expect(await listMonthExpenses(db, "2026-12")).toHaveLength(1);
    expect(await undoShopping(db, (r2 as { undoId: string }).undoId, now)).toBe(true);
    expect((await listProjectItems(db, pid))[0]).toMatchObject({ done: false, checked: true });

    // Undo the first one: stock and expense come back.
    expect(await undoShopping(db, (r as { undoId: string }).undoId, new Date(now.getTime() + 5000))).toBe(true);
    expect(await getItem(db, milk)).toMatchObject({ amount: 0, needNow: true, checked: true });
    expect(await getItem(db, salt)).toMatchObject({ state: "out", checked: true });
    expect(await listMonthExpenses(db, "2026-12")).toHaveLength(0);
    expect(await undoShopping(db, (r as { undoId: string }).undoId, now)).toBe(false);
  });

  it("project-only section is logged as בית", async () => {
    const { db } = await seed();
    const pid = ((await addProject(db, { name: "מדף", status: "בעבודה" }, now)) as { project: { id: string } }).project.id;
    const piId = ((await addProjectItem(db, pid, "buy", { text: "ברגים" }, now)) as { item: { id: string } }).item.id;
    await setChecked(db, "project", piId, true);
    await finishShopping(db, { store: "", total: "10", paidBy: "a@b.c" }, now);
    expect((await listMonthExpenses(db, "2026-12"))[0]).toMatchObject({ category: "בית", note: "קניות: פריט אחד" });
  });

  it("rejects nothing ticked and a bad sum without changing anything", async () => {
    const { db, add } = await seed();
    const id = await add("חלב", {}, { checked: true });
    expect(await finishShopping(db, { store: "x", total: "", paidBy: "a" }, now)).toEqual({ ok: false, error: expect.any(String) });
    expect(await finishShopping(db, { store: "", total: "abc", paidBy: "a" }, now)).toEqual({ ok: false, error: expect.stringContaining("סכום") });
    expect((await getItem(db, id))?.amount).toBe(0);
    await db.repo<Item>("inventory").update(id, { checked: false });
    expect(await finishShopping(db, { store: "", total: "", paidBy: "a" }, now)).toMatchObject({ ok: false });
  });

  it("undo is refused when too late, or when the id is unknown, and skips deleted items", async () => {
    const { db, add } = await seed();
    const id = await add("חלב", {}, { checked: true });
    const r = (await finishShopping(db, { store: "", total: "", paidBy: "a" }, now)) as { undoId: string };
    expect(await undoShopping(db, r.undoId, new Date(now.getTime() + 120_000))).toBe(false);
    expect((await getItem(db, id))?.amount).toBe(2);
    expect(await undoShopping(db, "nope", now)).toBe(false);

    const id2 = await add("גבינה", {}, { checked: true });
    const pid = ((await addProject(db, { name: "מדף", status: "בעבודה" }, now)) as { project: { id: string } }).project.id;
    const piId = ((await addProjectItem(db, pid, "buy", { text: "ברגים" }, now)) as { item: { id: string } }).item.id;
    await setChecked(db, "project", piId, true);
    const r2 = (await finishShopping(db, { store: "", total: "", paidBy: "a" }, now)) as { undoId: string };
    await db.repo<Item>("inventory").delete(id2);
    await db.repo("project-items").delete(piId);
    expect(await undoShopping(db, r2.undoId, now)).toBe(true);
    expect(await getItem(db, id2)).toBeUndefined();
  });
});
