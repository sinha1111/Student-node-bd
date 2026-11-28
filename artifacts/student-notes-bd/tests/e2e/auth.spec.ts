import { expect, test } from "@playwright/test";
import { mockSupabase } from "./helpers";

test.describe("auth & navigation (Supabase mocked)", () => {
  test("login page renders", async ({ page }) => {
    await mockSupabase(page);
    await page.goto("/login");
    await expect(page.getByText("Welcome back")).toBeVisible();
    await expect(page.getByPlaceholder("your@email.com")).toBeVisible();
    await expect(page.getByText("Sign In")).toBeVisible();
  });

  test("wrong password shows the server error", async ({ page }) => {
    await mockSupabase(page, {
      login: () => ({ error: "Incorrect email or password. 4 attempt(s) remaining." }),
    });
    await page.goto("/login");
    await page.getByPlaceholder("your@email.com").fill("test@example.com");
    await page.getByPlaceholder("••••••••").fill("wrongpass");
    await page.getByText("Sign In").click();
    await expect(page.getByText(/Incorrect email or password/)).toBeVisible();
    await expect(page).toHaveURL(/login/);
  });

  test("successful login leaves the login page", async ({ page }) => {
    await mockSupabase(page);
    await page.goto("/login");
    await page.getByPlaceholder("your@email.com").fill("test@example.com");
    await page.getByPlaceholder("••••••••").fill("secret123");
    await page.getByText("Sign In").click();
    await expect(page).not.toHaveURL(/login/);
  });

  test("protected route redirects to login when logged out", async ({ page }) => {
    await mockSupabase(page);
    await page.goto("/leaderboard");
    await expect(page).toHaveURL(/login/);
  });

  test("register page has all fields and links back to login", async ({ page }) => {
    await mockSupabase(page);
    await page.goto("/register");
    for (const ph of ["Your full name", "your@email.com", "At least 6 characters", "Repeat password"]) {
      await expect(page.getByPlaceholder(ph)).toBeVisible();
    }
    await page.getByText("Sign in").click();
    await expect(page).toHaveURL(/login/);
  });

  test("forgot-password shows the support email option", async ({ page }) => {
    await mockSupabase(page);
    await page.goto("/forgot-password");
    await expect(page.getByText("Email Support")).toBeVisible();
  });

  test("privacy policy link opens the hosted policy", async ({ page, context }) => {
    await mockSupabase(page);
    await context.route("**/app-privacy-center.blogspot.com/**", (r) => r.fulfill({ status: 200, body: "ok" }));
    await page.goto("/login");
    const [popup] = await Promise.all([
      context.waitForEvent("page"),
      page.getByText("Privacy Policy").click(),
    ]);
    expect(popup.url()).toContain("app-privacy-center.blogspot.com/2026/06/student-notes-bd.html");
  });

  test("no console errors on the login page", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await mockSupabase(page);
    await page.goto("/login");
    await expect(page.getByText("Welcome back")).toBeVisible();
    expect(errors).toEqual([]);
  });
});
