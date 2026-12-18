import { expect, test } from "@playwright/test"

test("switches theme and persists the preference", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" })
  await page.goto("/")
  await expect(page.locator("html")).toHaveClass(/light/)
  await page.getByTestId("theme-toggle").click()
  await page.getByRole("menuitemradio", { name: "다크" }).click()
  await expect(page.locator("html")).toHaveClass(/dark/)
  await page.reload()
  await expect(page.locator("html")).toHaveClass(/dark/)
  await page.getByTestId("theme-toggle").click()
  await page.getByRole("menuitemradio", { name: "시스템 설정" }).click()
  await expect(page.locator("html")).toHaveClass(/light/)
})
