import { expect, test } from "@playwright/test";

test("anonymous dashboard, filtering, investigation, drafts and quarantine", async ({ page, context }, testInfo) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const capture = async (name: string) => {
    if (process.env.SWIFTSHIP_CAPTURE_EVIDENCE === "1") {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: testInfo.outputPath(name + ".png"), fullPage: true });
    }
  };
  await page.goto("/overview");
  await expect(page.getByText("$26,101.57", { exact: true })).toBeVisible();
  await expect(page.getByText("23.81%", { exact: true })).toBeVisible();
  await expect(page.locator(".efferd-grid .recharts-surface")).toHaveCount(4);
  await page.getByLabel("Chart range").selectOption("7");
  await expect(page.getByText("$26,101.57", { exact: true })).toBeVisible();
  await page.getByLabel("Chart range").selectOption("all");
  await capture("overview");
  await page.getByRole("button", { name: "Methodology" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Methodology" })).toBeFocused();
  await page.getByLabel("Carrier", { exact: true }).selectOption("ALDER_LINE");
  await expect(page.getByText("$5,943.74", { exact:true }).first()).toBeVisible();
  await page.getByLabel("Customer tier").selectOption("UNKNOWN");
  await page.getByLabel("Exception type").selectOption("SLA_BREACH");
  await expect(page.getByText("No exceptions match these filters.")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByText("$26,101.57", { exact: true })).toBeVisible();
  await page.getByRole("navigation", { name:"Control Tower" }).getByRole("link", { name: "Exceptions" }).click();
  await expect(page.getByRole("link", { name: "SS-0006" }).first()).toBeVisible();
  await capture("exceptions");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Page 2")).toBeVisible();
  await page.getByLabel("Sort by impact").selectOption("impact_asc");
  await expect(page.getByText("Page 1")).toBeVisible();
  await page.getByLabel("Order reference").fill("SS-0006");
  await page.getByRole("button", { name:"Search", exact:true }).click();
  await page.getByLabel("Sort by impact").selectOption("impact_desc");
  await page.getByRole("link", { name: "SS-0006" }).first().click();
  await expect(page.getByRole("heading", { name: "SS-0006" })).toBeVisible();
  for (const heading of ["ERP order", "Carrier tracking", "Billing records", "Diagnosis"]) {
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  }
  const columns=await page.locator(".evidence-grid > section").evaluateAll(sections=>sections.map(section=>section.getBoundingClientRect().x));
  expect(columns).toHaveLength(3);
  expect(columns[0]! < columns[1]! && columns[1]! < columns[2]!).toBe(true);
  await page.getByText("Customer Update", { exact:true }).click();
  await page.getByRole("button", { name:"Copy draft" }).click();
  await expect(page.getByText("Draft copied.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("TRK-0006-05");
  await capture("investigation");
  const investigationUrl=page.url();
  await page.getByRole("link", { name:"Billing Overcharge", exact:true }).click();
  await page.getByText("Carrier Dispute", { exact:true }).click();
  await expect(page.getByText(/USD 843\.79 as potentially disputable/)).toBeVisible();
  await page.getByRole("navigation", { name:"Control Tower" }).getByRole("link", { name:"Data Health" }).click();
  await expect(page.getByRole("heading", { name:"Ingestion history" })).toBeVisible();
  await page.getByText("By source", { exact:true }).click();
  await expect(page.getByText(/128 accepted of 132/)).toBeVisible();
  await page.getByRole("button", { name:"Replay demo baseline" }).click();
  await expect(page.getByText(/No records were inserted by this request/)).toBeVisible();
  await capture("data-health");
  await page.getByRole("button", { name:"Quarantine" }).click();
  await expect(page.getByRole("heading", { name:"Quarantined records" })).toBeVisible();
  await page.locator("tbody button").first().click();
  await expect(page.getByRole("heading", { name:"Rejected payload" })).toBeVisible();
  await page.getByRole("button", { name:"Show provenance" }).click();
  await expect(page.getByText(/SHA-256/)).toBeVisible();
  await capture("quarantine");
  for (const type of ["STALLED_SHIPMENT","ORPHAN_CONFLICT"]) {
    await page.goto("/exceptions?type="+type);
    await expect(page.getByLabel("Exception type")).toHaveValue(type);
    await page.locator("tbody a").first().click();
    await expect(page.getByRole("heading", { name:"Diagnosis" })).toBeVisible();
    if(type==="ORPHAN_CONFLICT") await expect(page.getByText("No matching ERP order.")).toBeVisible();
  }
  for (const width of [1024, 768, 375]) {
    await page.setViewportSize({ width, height: 850 });
    for (const url of ["/overview", "/exceptions", "/data-health", investigationUrl]) {
      await page.goto(url);
      await expect(page.getByRole("heading", { level:1 }).last()).toBeAttached();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }
  await page.goto("/overview");
  await expect(page.getByText("$26,101.57", { exact: true })).toBeVisible();
  await capture("overview-mobile");
  await page.goto(investigationUrl);
  await expect(page.getByRole("heading", { name:"Diagnosis" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await capture("investigation-mobile");
  await page.route("**/api/overview", route => route.abort(), {times:1});
  await page.goto("/overview");
  await expect(page.locator("#workspace").getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name:"Retry" }).click();
  await expect(page.getByText("$26,101.57", { exact:true })).toBeVisible();
});
