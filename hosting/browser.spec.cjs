const { test, expect } = require("@playwright/test");
const { resolve } = require("node:path");
test("Static build runs MiniLM, exports, saves and reopens without backend calls", async ({
  page,
}) => {
  const unexpected = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (
      !["blob:", "data:"].includes(url.protocol) &&
      (url.host !== "127.0.0.1:8897" ||
        url.pathname.startsWith("/api/") ||
        request.method() !== "GET")
    )
      unexpected.push(url.pathname);
  });
  page.on("pageerror", (err) => unexpected.push(err.message));
  page.on("console", (msg) => {
    if (["error", "warning"].includes(msg.type()))
      console.log(msg.text().slice(0, 500));
  });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/#sample");
  await expect(
    page.getByRole("img", { name: "Skill coverage 80%" }),
  ).toBeVisible({ timeout: 30000 });
  await expect(page.getByText("41%", { exact: true }).first()).toBeVisible();
  await click("Save report");
  await page.getByLabel("Report name").fill("Browser draft");
  await click("Save to history");
  await page.getByRole("link", { name: "Saved to history" }).click();
  await page.reload();
  await page.getByRole("link", { name: "Open Browser draft" }).click();
  const download = page.waitForEvent("download");
  await click("Download PDF");
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
  await page.getByRole("link", { name: "History", exact: true }).click();
  await click("Delete Browser draft");
  await click("Delete report");
  await expect(
    page.getByRole("button", { name: "Delete Browser draft" }),
  ).toHaveCount(0);
  for (const kind of ["docx", "pdf"]) {
    await page.goto("/#analyzer");
    await page
      .getByLabel("Resume file", { exact: true })
      .setInputFiles(resolve(__dirname, "../examples/resume." + kind));
    await expect(page.getByLabel("Resume text")).toHaveValue(/Python/);
    await click("Remove");
  }
  expect(unexpected).toEqual([]);
});
