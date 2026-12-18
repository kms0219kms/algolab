import { expect, test } from "@playwright/test"
import { runSmallBenchmark } from "./helpers"

test("saves to local history, restores, and deletes", async ({ page }) => {
  await page.goto("/history")
  await expect(page.getByTestId("history-empty")).toBeVisible()

  await runSmallBenchmark(page)
  await page.getByTestId("save-history").click()
  await expect(page.getByTestId("save-history")).toHaveText(/저장됨/)

  await page
    .getByRole("navigation", { name: "주요 메뉴" })
    .getByRole("link", { name: "기록" })
    .click()
  await expect(page.getByTestId("history-item")).toHaveCount(1)
  await page.reload()
  await expect(page.getByTestId("history-item")).toHaveCount(1)

  await page.getByTestId("history-restore").click()
  await expect(page).toHaveURL(/\/lab\?tab=benchmark/)
  await expect(page.getByTestId("import-banner")).toContainText("로컬 기록")
  await expect(page.getByTestId("imported-results-table")).toBeVisible()

  await page.goto("/history")
  await page.getByTestId("clear-history").click()
  await page.getByTestId("confirm-clear").click()
  await expect(page.getByTestId("history-empty")).toBeVisible()
})
