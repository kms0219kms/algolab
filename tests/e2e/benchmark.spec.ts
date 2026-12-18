import { expect, test } from "@playwright/test"
import { runSmallBenchmark } from "./helpers"

test("runs a benchmark in a worker and shows results", async ({ page }) => {
  await page.goto("/lab?tab=benchmark")
  await expect(page.getByTestId("benchmark-empty")).toBeVisible()
  await runSmallBenchmark(page)
  // 4 default algorithms × 2 sizes
  await expect(
    page.getByTestId("local-results-table").locator("tbody tr")
  ).toHaveCount(8)
  await expect(
    page.getByRole("figure", { name: /입력 크기 차트/ })
  ).toBeVisible()
  await page.getByRole("tab", { name: "비교" }).click()
  await page.getByRole("switch", { name: "Y 로그" }).click()
  await expect(page.getByRole("figure", { name: /비교 횟수/ })).toBeVisible()
})

test("cancels a long benchmark promptly and can run again", async ({
  page,
}) => {
  await page.goto("/lab?tab=benchmark")
  await page.getByTestId("bench-algo-bubble").click()
  await page.getByTestId("sizes-input").fill("8000, 12000")
  await page.getByTestId("sizes-input").press("Enter")
  await page.getByTestId("repetitions-input").fill("10")
  await page.getByTestId("run-benchmark").click()
  // Heavy (but allowed) workloads require explicit confirmation.
  const confirm = page.getByRole("alertdialog")
  await expect(confirm).toBeVisible()
  await confirm.getByRole("button", { name: "실행" }).click()
  await expect(page.getByTestId("benchmark-progress")).toBeVisible()
  // The UI thread stays responsive while the worker runs.
  await page.getByTestId("tab-visualize").click()
  await page.getByTestId("tab-benchmark").click()
  const started = Date.now()
  await page.getByTestId("cancel-benchmark").click()
  await expect(page.getByTestId("benchmark-cancelled")).toBeVisible()
  expect(Date.now() - started).toBeLessThan(3000)

  await page.getByTestId("bench-algo-bubble").click()
  await page.getByTestId("sizes-input").fill("100")
  await page.getByTestId("sizes-input").press("Enter")
  await page.getByTestId("repetitions-input").fill("2")
  await page.getByTestId("run-benchmark").click()
  await expect(page.getByTestId("benchmark-completed")).toBeVisible({
    timeout: 60_000,
  })
})

test("blocks configurations above workload limits", async ({ page }) => {
  await page.goto("/lab?tab=benchmark")
  await page.getByTestId("bench-algo-bubble").click()
  await page.getByTestId("sizes-input").fill("100000")
  await page.getByTestId("sizes-input").press("Enter")
  await expect(page.getByText("실행할 수 없는 설정")).toBeVisible()
  await expect(page.getByTestId("run-benchmark")).toBeDisabled()
})
