import { expect, test } from "@playwright/test";

test("health endpoint is public", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.ok()).toBe(true);
  expect((await res.json()).status).toBe("ok");
});

test("home redirects to login when signed out", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: "Sign in with Google" })).toBeVisible();
});

test("sections are private", async ({ page }) => {
  await page.goto("/expenses");
  await expect(page).toHaveURL(/\/login$/);
});

test("login shows error for blocked account", async ({ page }) => {
  await page.goto("/login?error=AccessDenied");
  await expect(page.getByText("This Google account isn't on the list", { exact: false })).toBeVisible();
});
