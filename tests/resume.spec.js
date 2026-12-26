const { test, expect } = require("@playwright/test");
const { readFileSync } = require("node:fs");
const { randomUUID } = require("node:crypto");
const button = (page, name) => page.getByRole("button", { name, exact: true });
const link = (page, name) => page.getByRole("link", { name, exact: true });
const sample = async (page) => {
  await page.goto("/");
  await link(page, "View sample report").click();
  await expect(page.getByText("80%", { exact: true }).first()).toBeVisible({
    timeout: 20000,
  });
};
const example = (name) => readFileSync("examples/" + name + ".txt", "utf8");
const errors = new WeakMap();
test.beforeEach(async ({ page }) => {
  errors.set(page, []);
  page.on("pageerror", (error) => errors.get(page).push(error.message));
});
test.afterEach(async ({ page }) => expect(errors.get(page)).toEqual([]));
test("Sample evidence, passage comparison and export", async ({ page }) => {
  await sample(page);
  await expect(page.getByText("41%", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("22%", { exact: true }).first()).toBeVisible();
  await button(page, "Docker").click();
  await expect(page.locator("main")).toContainText("Excel and Docker");
  await button(page, "Semantic match").click();
  await expect(page.locator("main")).toContainText("12,000 readings");
  const downloaded = page.waitForEvent("download");
  await button(page, "Download PDF").click();
  const pdf = await downloaded;
  expect(
    readFileSync(await pdf.path())
      .slice(0, 5)
      .toString(),
  ).toBe("%PDF-");
});
test("Writing coach and a seven-day plan", async ({ page }) => {
  await sample(page);
  await button(page, "Career plan").click();
  await expect(page.getByText("Day 7", { exact: true })).toBeVisible();
  await button(page, "Writing coach").click();
  await button(page, "Suggest rewrites").click();
  await button(page, "Use in draft").first().click();
  await button(page, "Review in analyzer").click();
  await expect(page.getByLabel("Resume text")).toHaveValue(/12,000/);
});
test("Application kit and a second resume", async ({ page }) => {
  await sample(page);
  await button(page, "Application kit").click();
  await expect(page.getByLabel("Cover letter draft")).toHaveValue(
    /Dear Hiring Team/,
  );
  await button(page, "Interview practice").click();
  await page.getByLabel("Your practice answer").fill("I checked the totals.");
  await button(page, "Next question").click();
  await expect(page.getByText(/Question 2 of/)).toBeVisible();
  await button(page, "Compare CVs").click();
  await page
    .getByLabel("Second resume file")
    .setInputFiles("examples/resume-b.txt");
  await expect(
    page.getByPlaceholder("Or paste the second resume here"),
  ).toHaveValue(/Excel/);
  await button(page, "Compare resumes").click();
  await expect(page.locator("table.score-table")).toContainText("90%");
});
for (const ext of ["pdf", "docx", "txt"]) {
  test("Analyze a " + ext + " upload", async ({ page }) => {
    await page.goto("/#analyzer");
    await page
      .getByLabel("Resume file", { exact: true })
      .setInputFiles("examples/resume." + ext);
    await expect(page.getByLabel("Resume text")).toHaveValue(/Python/);
    await page
      .getByRole("textbox", { name: "Job description" })
      .fill(example("role"));
    await button(page, "Analyze match").click();
    await expect(page.getByText("80%", { exact: true }).first()).toBeVisible({
      timeout: 12000,
    });
  });
}
test("Local account, checklist, two saved drafts, rename and deletion", async ({
  page,
}) => {
  await sample(page);
  await button(page, "Save report").click();
  await button(page, "Create account").click();
  const name = "student_" + randomUUID().slice(0, 8);
  await page.locator("#username").fill(name);
  await page.locator("#password").fill(randomUUID());
  await page.locator("dialog button[type=submit]").click();
  async function save(title) {
    await page.getByLabel("Report name").fill(title);
    await button(page, "Save to history").click();
    await link(page, "Saved to history").click();
    await expect(link(page, "Open " + title)).toBeVisible();
  }
  await save("First draft");
  await link(page, "Open First draft").click();
  await button(page, "Career plan").click();
  await page.getByText("Day 1", { exact: true }).click();
  await button(page, "Save progress").click();
  await expect(link(page, "Saved to history")).toBeVisible();
  await button(page, "Edit inputs").click();
  await page.getByLabel("Resume text").fill(example("resume-b"));
  await button(page, "Analyze match").click();
  await button(page, "Save report").click();
  await save("Second draft");
  await expect(page.locator(".changes")).toContainText("Excel");
  await expect(page.locator(".changes")).toContainText("+10 pts");
  await button(page, "Rename Second draft").click();
  await page.locator("dialog input").fill("Updated draft");
  await button(page, "Save name").click();
  await button(page, "Delete Updated draft").click();
  await button(page, "Delete report").click();
  await expect(link(page, "Open Updated draft")).toHaveCount(0);
  await button(page, "Account for " + name).click();
  await button(page, "Sign out").click();
  await expect(button(page, "Sign in")).toBeVisible();
});
test("Phone layout and theme preference", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await sample(page);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await button(page, "Use dark mode").click();
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
});
