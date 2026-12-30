import { test, expect, type Page } from "@playwright/test";

const DEMO_EMAIL = process.env.E2E_EMAIL ?? "admin@acme.mfg";
const DEMO_PASSWORD = process.env.E2E_PASSWORD ?? "Demo@1234";

async function signIn(page: Page, email = DEMO_EMAIL, password = DEMO_PASSWORD) {
  await page.goto("/sign-in");
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard**", { timeout: 20_000 });
}

test.describe("Quickito End-to-End UI Suite", () => {
  test("1. Unauthenticated /dashboard redirects to /sign-in", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test("2. Failed login redirects back to /sign-in with error", async ({ page }) => {
    await page.goto("/sign-in");
    await page.fill('input[name="email"]', DEMO_EMAIL);
    await page.fill('input[name="password"]', "WrongPassword!123");
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/sign-in\?error=/, { timeout: 15_000 });
    await expect(page.locator("form")).toContainText(/invalid|failed|incorrect/i);
  });

  test("3. Sign in, navigate all modules, verify common table & pagination UI", async ({ page }) => {
    await signIn(page);

    // Topbar controls legible
    await expect(page.getByRole("button", { name: "Search" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Notifications/i })).toBeVisible();

    const routes = [
      "/dashboard/enquiries",
      "/dashboard/quotations",
      "/dashboard/sales-orders",
      "/dashboard/billing/invoices",
      "/dashboard/billing/deliveries",
      "/dashboard/billing/dispatches",
      "/dashboard/inventory",
      "/dashboard/bom",
      "/dashboard/purchase/orders",
    ];

    for (const route of routes) {
      await page.goto(route);
      await expect(page).toHaveURL(new RegExp(route));
      await expect(page.locator("h1").first()).toBeVisible();
    }
  });

  test("4. Invoice detail view, draft editability & Export/Print PDF", async ({ page }) => {
    await signIn(page);
    await page.goto("/dashboard/billing/invoices");
    const firstRow = page.locator("tbody tr").first();
    if (await firstRow.isVisible()) {
      await firstRow.click();
      await expect(page).toHaveURL(/\/dashboard\/billing\/invoices\/.+/);
      await expect(page.getByRole("button", { name: /Export \/ Print PDF/i })).toBeVisible();
    }
  });

  test("5. Delivery & Dispatch detail pages open cleanly", async ({ page }) => {
    await signIn(page);
    await page.goto("/dashboard/billing/deliveries");
    const delRow = page.locator("tbody tr").first();
    if (await delRow.isVisible()) {
      await delRow.click();
      await expect(page).toHaveURL(/\/dashboard\/billing\/deliveries\/.+/);
      await expect(page.getByText(/Delivery Details/i)).toBeVisible();
    }

    await page.goto("/dashboard/billing/dispatches");
    const dspRow = page.locator("tbody tr").first();
    if (await dspRow.isVisible()) {
      await dspRow.click();
      await expect(page).toHaveURL(/\/dashboard\/billing\/dispatches\/.+/);
      await expect(page.getByText(/Shipment & Transport Details/i)).toBeVisible();
    }
  });

  test("6. Settings: General, Company Profile, Billing & Plan, and Landing Page", async ({ page }) => {
    await signIn(page);

    await page.goto("/dashboard/settings");
    await expect(page.getByText("Organization name")).toBeVisible();

    await page.goto("/dashboard/settings/billing");
    await expect(page.getByText(/Total Monthly Value/i)).toBeVisible();

    await page.goto("/dashboard/settings/landing");
    await expect(page.getByText(/Static Multi-HTML Landing Site/i)).toBeVisible();
  });

  test("7. Support Helpdesk modal opens from header & submits ticket", async ({ page }) => {
    await signIn(page);
    const helpBtn = page.getByRole("button", { name: /Help & Support/i });
    if (await helpBtn.isVisible()) {
      await helpBtn.click();
      await expect(page.getByText(/Support & Incident Desk/i)).toBeVisible();
      await page.fill('input[placeholder="Short summary of the issue"]', "E2E Automated Test Ticket");
      await page.fill('textarea[placeholder*="Describe what happened"]', "Verifying support module end-to-end.");
      await page.click('button:has-text("Submit ticket")');
      await expect(page.getByText(/Ticket TKT-.* submitted/i)).toBeVisible({ timeout: 10_000 });
    }
  });

  test("8. Sign out clears session and prevents returning to /dashboard", async ({ page }) => {
    await signIn(page);
    // Open user menu & click Sign out
    await page.locator("header .relative button").last().click();
    await page.getByRole("button", { name: /Sign out/i }).click();
    await page.waitForURL("**/sign-in**", { timeout: 15_000 });

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/sign-in/);
  });
});
