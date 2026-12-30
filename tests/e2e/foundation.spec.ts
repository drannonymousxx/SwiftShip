import { expect, test } from "@playwright/test";

for (const width of [1440, 1024, 768, 375]) {
  test(`loads the landing page at ${width}px without overflow`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "See where revenue slips. Know what to do next." })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await expect(page.locator(".hero-stage").getByRole("link", { name: "Open Control Tower" })).toHaveCount(1);
    const wordmark = page.locator(".landing-footer-wordmark");
    await expect(wordmark).toHaveText("SwiftShip");
    expect(await page.locator(".nebula-video").getAttribute("src")).toBeNull();
    const question = page.locator(".landing-faq summary").first();
    await question.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".landing-faq details").first()).toHaveAttribute("open", "");
    expect(await page.locator(".hero-action").evaluate(element => getComputedStyle(element, "::after").animationName)).toBe("none");
    const brandStyles = await page.locator(".landing-nav .brand").evaluate(element => {
      const style = getComputedStyle(element);
      return [style.fontFamily, style.fontWeight, style.fontVariationSettings];
    });
    expect(await wordmark.evaluate(element => {
      const style = getComputedStyle(element);
      return [style.fontFamily, style.fontWeight, style.fontVariationSettings];
    })).toEqual(brandStyles);
    if (process.env.SWIFTSHIP_CAPTURE_EVIDENCE === "1" && (width === 1440 || width === 375)) {
      await page.screenshot({ path: testInfo.outputPath(`landing-${width}.png`), fullPage: true });
    }
  });
}

test("offers keyboard recovery from an unavailable route", async ({ page }) => {
  const response = await page.goto("/missing");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page unavailable" })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Return home" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "See where revenue slips. Know what to do next." })).toBeVisible();
});

test("uses the supplied Inter face and reference hero entrance timings", async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion:"no-preference" });
  await page.goto("/");
  const headlines=page.locator(".hero-copy h1 b");
  await expect(page.locator(".hero-stage")).toHaveAttribute("data-intro", "play");
  const timings=await headlines.evaluateAll(lines=>lines.map(line=>{
    const style=getComputedStyle(line);
    return [style.animationDelay,style.animationDuration,style.animationTimingFunction];
  }));
  expect(timings).toEqual([["0.34s","0.95s","cubic-bezier(0.18, 0.85, 0.26, 1)"],["0.48s","0.95s","cubic-bezier(0.18, 0.85, 0.26, 1)"]]);
  const fontLoaded=await page.evaluate(async()=>{
    await document.fonts.ready;
    return [...document.fonts].some(font=>font.family==="Swift Inter" && font.status==="loaded");
  });
  expect(fontLoaded).toBe(true);
  await expect.poll(()=>headlines.first().evaluate(line=>{
    const transform=getComputedStyle(line).transform;
    return transform==="none" || new DOMMatrix(transform).isIdentity;
  })).toBe(true);
  const clip=page.locator(".nebula-video");
  await expect.poll(()=>clip.evaluate((video: HTMLVideoElement)=>video.currentTime)).toBeGreaterThan(0);
  expect(await clip.evaluate((video: HTMLVideoElement)=>[video.duration,video.videoWidth,video.videoHeight])).toEqual([8.25,1664,1248]);
  if (process.env.SWIFTSHIP_CAPTURE_EVIDENCE === "1") await page.screenshot({ path:testInfo.outputPath("nebula-playing.png") });
  await expect(page.getByRole("button", { name: "Pause background video" })).toHaveCount(0);
  expect(await page.locator(".hero-action").evaluate(element => getComputedStyle(element, "::after").animationName)).toBe("orbit-border");
  const wordmark = page.locator(".landing-footer-wordmark");
  expect(await wordmark.evaluate(element => getComputedStyle(element).animationName)).toBe("none");
  await expect(wordmark.locator("svg")).toHaveCount(0);
  await page.locator("footer").scrollIntoViewIfNeeded();
  await expect.poll(() => clip.evaluate((video: HTMLVideoElement) => video.paused)).toBe(true);
  await expect(page.getByRole("button", { name: /profile motion/i })).toHaveCount(0);
  await page.emulateMedia({ reducedMotion:"reduce" });
  await expect(wordmark).toBeVisible();
  await expect.poll(()=>clip.evaluate((video: HTMLVideoElement)=>video.paused)).toBe(true);
  expect(await headlines.first().evaluate(line=>getComputedStyle(line).animationName)).toBe("none");
});
