import { expect, type Page } from "@playwright/test"

/** Configures a small, fast benchmark and runs it to completion. */
export async function runSmallBenchmark(page: Page, sizes = "100, 200") {
  await page.goto("/lab?tab=benchmark")
  await page.getByTestId("sizes-input").fill(sizes)
  await page.getByTestId("sizes-input").press("Enter")
  await page.getByTestId("repetitions-input").fill("3")
  await page.getByTestId("run-benchmark").click()
  await expect(page.getByTestId("benchmark-completed")).toBeVisible({
    timeout: 60_000,
  })
  await expect(page.getByTestId("local-results-table")).toBeVisible()
}
