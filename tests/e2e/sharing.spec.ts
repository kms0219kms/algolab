import { expect, test } from "@playwright/test"
import { runSmallBenchmark } from "./helpers"

test("shares a configuration via URL fragment and restores it", async ({
  page,
  context,
}) => {
  await page.goto("/lab")
  await page.getByTestId("seed-input").fill("777")
  await page.getByTestId("seed-input").press("Enter")
  await page.getByTestId("share-button").click()
  const urlInput = page.getByTestId("share-url")
  await expect(urlInput).toHaveValue(/\/lab#e=v1\.(gzip|json)\./)
  const url = await urlInput.inputValue()

  const other = await context.newPage()
  await other.goto(url)
  await expect(other.getByTestId("import-banner")).toBeVisible()
  await expect(other.getByTestId("seed-input")).toHaveValue("777")
  // Never auto-runs
  await other.getByTestId("tab-benchmark").click()
  await expect(other.getByTestId("benchmark-empty")).toBeVisible()
})

test("shares results and shows them separately as imported", async ({
  page,
  context,
}) => {
  await runSmallBenchmark(page)
  await page.getByTestId("share-button").click()
  await page.getByTestId("share-mode-results").click()
  await expect(page.getByTestId("share-url")).toHaveValue(/#e=v1\./)
  const url = await page.getByTestId("share-url").inputValue()

  const other = await context.newPage()
  await other.goto(url)
  await expect(other.getByTestId("import-banner")).toContainText("가져온 결과")
  await other.getByTestId("tab-benchmark").click()
  await expect(other.getByTestId("imported-results-table")).toBeVisible()
  await expect(other.getByTestId("local-results-table")).toHaveCount(0)
  await expect(other.getByTestId("run-benchmark")).toHaveText(/다시 측정/)
})

test("reports malformed share links without changing settings", async ({
  page,
}) => {
  await page.goto("/lab#e=v1.gzip.!!!notbase64")
  await expect(page.getByTestId("import-error")).toContainText("Base64URL")
  await expect(page.getByTestId("seed-input")).toHaveValue("20261218")
  await page.goto("/lab#e=v7.json.AAAA")
  await expect(page.getByTestId("import-error")).toContainText(
    "지원하지 않는 공유 링크 버전"
  )
})
