import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./helpers";

async function addItem(page: Page, f: { name: string; store: string; note?: string }) {
  await page.goto("/inventory/new");
  await page.getByLabel("שם").fill(f.name);
  await page.getByRole("group", { name: "מקום" }).getByRole("radio", { name: "מקרר" }).check();
  await page.getByRole("group", { name: "קטגוריה" }).getByRole("radio", { name: "אחר" }).check();
  await page.getByLabel("כמות", { exact: true }).fill("0");
  await page.getByLabel("כמה צריך שיהיה בבית").fill("2");
  await page.getByLabel("איפה קונים (לא חובה)").fill(f.store);
  if (f.note) await page.getByLabel("הערה (מותג, 3%… לא חובה)").fill(f.note);
  await page.getByRole("button", { name: "שמירה" }).click();
  await expect(page).toHaveURL(/\/inventory$/);
}

async function removeItem(page: Page, name: string) {
  await page.goto("/inventory");
  await page.getByRole("link", { name, exact: true }).first().click();
  await page.getByRole("button", { name: "מחיקת פריט" }).click();
  await page.getByRole("button", { name: "כן, למחוק" }).click();
  await expect(page).toHaveURL(/\/inventory$/);
}

test("tick in the store, finish with a sum: stock updated, expense logged, unticked stays, undo", async ({ page }) => {
  await signIn(page);
  const id = Date.now();
  const store = `חנות ${id}`;
  const milk = `חלב ${id}`;
  const rice = `אורז ${id}`;
  const salt = `מלח ${id}`;
  const project = `מדף ${id}`;
  const screws = `ברגים ${id}`;

  await addItem(page, { name: milk, store, note: "3%" });
  await addItem(page, { name: rice, store });
  await addItem(page, { name: salt, store });

  // A to-buy item of a project lands under "פרויקט: <name>".
  await page.goto("/projects/new");
  await page.getByLabel("שם הפרויקט").fill(project);
  await page.getByRole("radio", { name: "בעבודה" }).check();
  await page.getByRole("button", { name: "שמירה" }).click();
  await expect(page).toHaveURL(/\/projects\/[^/]+$/);
  const buy = page.getByTestId("list-buy");
  await buy.getByLabel("פריט לקנייה").fill(screws);
  await buy.getByRole("button", { name: "הוספה" }).click();
  await expect(buy.getByText(screws)).toBeVisible();

  await page.goto("/inventory/shopping");
  const section = page.getByTestId(`store-${store}`);
  await expect(section.getByRole("heading", { level: 2 })).toContainText(store);
  await expect(section).toContainText(`${milk} ×2`);
  await expect(section).toContainText("3% · הוסיף:");
  await expect(page.getByRole("heading", { level: 3, name: `פרויקט: ${project}` })).toBeVisible();

  // Tick two: they sink to the bottom.
  await section.getByRole("checkbox", { name: new RegExp(milk) }).click();
  await section.getByRole("checkbox", { name: new RegExp(rice) }).click();
  await expect(section.getByRole("checkbox", { name: new RegExp(milk) })).toBeChecked();
  await expect(section.getByRole("checkbox").last()).toBeChecked();
  await expect(section.getByRole("checkbox").first()).not.toBeChecked();
  await expect(section).toContainText("2 מתוך 3 בעגלה");

  // The tick is shared: still there after a reload.
  await page.reload();
  await expect(page.getByTestId(`store-${store}`).getByRole("checkbox", { name: new RegExp(milk) })).toBeChecked();

  await page.getByTestId(`store-${store}`).getByRole("button", { name: /סיימנו קניות/ }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toContainText("2 פריטים חוזרים למלאי");
  await sheet.getByLabel(/כמה שילמנו/).fill("87.50");
  await sheet.getByRole("button", { name: "שמירה" }).click();

  // Done: undo toast; the unticked item stays, ticked ones left the list.
  const toast = page.getByRole("status").filter({ hasText: "פריטים עודכנו" });
  await expect(toast).toBeVisible();
  await expect(page.getByTestId("shopping-list")).toContainText(salt);
  await expect(page.getByTestId("shopping-list")).not.toContainText(milk);

  await page.goto("/inventory");
  await expect(page.getByRole("button", { name: `כמות: ${milk}`, exact: true })).toHaveText("2 מתוך 2");

  await page.goto("/expenses");
  await expect(page.getByText(`קניות: ${store} · 2 פריטים`)).toBeVisible();

  // Undo (within 10 seconds): stock and expense go back.
  await page.goto("/inventory/shopping");
  await expect(page.getByTestId("shopping-list")).not.toContainText(rice);
  await page.goBack();
  await page.goBack();
  await page.goto("/inventory/shopping");
  await page.getByTestId(`store-${store}`).getByRole("checkbox", { name: new RegExp(salt) }).click();
  await page.getByTestId(`store-${store}`).getByRole("button", { name: /סיימנו קניות/ }).click();
  await page.getByRole("dialog").getByLabel(/כמה שילמנו/).fill("12");
  await page.getByRole("dialog").getByRole("button", { name: "שמירה" }).click();
  await expect(page.getByRole("status").filter({ hasText: "עודכן" })).toBeVisible();
  await expect(page.getByTestId("shopping-list")).not.toContainText(salt);
  await page.getByRole("button", { name: "ביטול" }).click();
  await expect(page.getByTestId("shopping-list")).toContainText(salt);
  await page.goto("/expenses");
  await expect(page.getByText(`קניות: ${store} · פריט אחד`)).toHaveCount(0);

  // The project item is finished from its own (no store) section, no sum.
  await page.goto("/inventory/shopping");
  const none = page.getByTestId("store-בלי מקום");
  await none.getByRole("checkbox", { name: new RegExp(screws) }).click();
  await none.getByRole("button", { name: /סיימנו קניות/ }).click();
  await expect(page.getByRole("dialog")).toContainText("יסומן כנקנה");
  await page.getByRole("dialog").getByRole("button", { name: "שמירה" }).click();
  await expect(page.getByTestId("shopping-list")).not.toContainText(screws);

  for (const name of [milk, rice, salt]) await removeItem(page, name);
  await page.goto("/projects");
  await page.getByRole("link", { name: project }).first().click();
  await page.getByRole("button", { name: "מחיקת פרויקט" }).click();
  await page.getByRole("button", { name: "כן, למחוק" }).click();
  await expect(page).toHaveURL(/\/projects$/);

  // The first finish logged ₪87.50: delete that expense too.
  await page.goto("/expenses");
  await page.getByRole("link", { name: new RegExp(store) }).click();
  await page.getByRole("button", { name: "מחיקת הוצאה" }).click();
  await page.getByRole("button", { name: "כן, למחוק" }).click();
  await expect(page.getByText(store)).toHaveCount(0);
});
