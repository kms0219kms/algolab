import { expect, test } from "@playwright/test"

for (const path of [
  "/",
  "/lab",
  "/lab?tab=benchmark",
  "/algorithms",
  "/history",
  "/about",
]) {
  test(`no horizontal page overflow on ${path}`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    )
    expect(overflow).toBeLessThanOrEqual(1)
    await expect(
      page.getByRole("navigation", { name: "주요 메뉴" })
    ).toBeVisible()
  })
}

test("visualization panes stack and remain usable on mobile", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "mobile layout only")
  await page.goto("/lab")
  const a = await page.getByTestId("sort-pane-0").boundingBox()
  const b = await page.getByTestId("sort-pane-1").boundingBox()
  expect(a && b && b.y > a.y + a.height - 1).toBe(true)
  await page.getByTestId("step-button").click()
  await expect(page.getByTestId("playback-status")).toHaveText("일시정지")
})
