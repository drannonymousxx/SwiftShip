import { expect, test } from "@playwright/test";

test("T32–T38 anonymous evaluator repairs, simulates and manages a dispute", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/data-health");
  await page.getByRole("button", { name: "Quarantine", exact: true }).click();
  await page.getByRole("button", { name: "SS-BAD-CARRIER" }).click();
  await expect(page.getByText("Missing required carrier code.", { exact: false }).first()).toBeVisible();
  const field = page.getByLabel("Corrected value");
  await field.fill("ALDER LINE");
  await page.getByRole("button", { name: "Validate correction", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "UNSUPPORTED_VALUE" })).toBeVisible();
  await page.getByRole("button", { name: "Validate and replay", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Correction rejected" })).toBeVisible();
  await field.fill("ALDER_LINE");
  await page.getByRole("button", { name: "Validate correction", exact: true }).click();
  await page.getByRole("button", { name: "Replay correction", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Correction accepted" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Correction source evidence" })).toHaveCount(2);
  await page.screenshot({ path: info.outputPath("replay-history.png"), fullPage: true });

  await page.getByRole("button", { name: "Source feeds" }).click();
  await page.getByRole("button", { name: "Simulate Dirty Feed" }).click();
  await expect(page.getByRole("status").filter({ hasText: "6 received, 3 accepted" })).toBeVisible();
  await expect(page.getByText(/Schema mapping.*promisedWindowEnd/)).toBeVisible();
  await page.screenshot({ path: info.outputPath("simulation.png"), fullPage: true });

  await page.goto("/exceptions?type=BILLING_OVERCHARGE");
  await page.locator("#workspace tbody").getByRole("link").first().click();
  for (const action of ["Approve Dispute", "Escalate", "Mark Resolved"]) {
    await page.getByRole("button", { name: action, exact: true }).click();
    await page.getByLabel("Reason for " + action.toLowerCase()).fill("Reviewed against the synthetic source records.");
    await page.getByRole("button", { name: "Confirm " + action.toLowerCase(), exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "State updated to" })).toBeVisible();
  }
  await page.reload();
  const history = page.getByRole("list", { name: "Exception audit history" });
  await expect(history.getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Mark Resolved", exact: true })).toBeDisabled();
  await page.screenshot({ path: info.outputPath("action-history.png"), fullPage: true });
  await page.setViewportSize({ width: 375, height: 850 });
  await expect(history.getByRole("listitem")).toHaveCount(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.screenshot({ path: info.outputPath("action-history-mobile.png"), fullPage: true });
});
