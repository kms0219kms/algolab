import { expect, test } from "@playwright/test"

test("visualization playback controls", async ({ page }) => {
  await page.goto("/lab")
  const status = page.getByTestId("playback-status")
  await expect(status).toHaveText("준비")
  await expect(page.getByTestId("sort-pane-0")).toBeVisible()
  await expect(page.getByTestId("sort-pane-1")).toBeVisible()
  await expect(page.locator("canvas")).toHaveCount(2)

  // Step once: both panes advance one event; status becomes paused.
  await page.getByTestId("step-button").click()
  await expect(status).toHaveText("일시정지")
  await expect(page.getByText("논리 단계 1", { exact: true })).toBeVisible()
  await expect(page.getByTestId("counter-0-이벤트")).toHaveText("1")
  await expect(page.getByTestId("counter-1-이벤트")).toHaveText("1")

  await page.getByTestId("play-toggle").click()
  await expect(status).toHaveText("재생 중")
  await expect
    .poll(async () =>
      Number(await page.getByTestId("counter-0-이벤트").textContent())
    )
    .toBeGreaterThan(3)
  await page.getByTestId("play-toggle").click()
  await expect(status).toHaveText("일시정지")

  await page.getByRole("button", { name: "끝까지" }).click()
  await expect(status).toHaveText("완료")
  await expect(page.getByTestId("operation-0")).toContainText("완료")

  await page.getByTestId("reset-button").click()
  await expect(status).toHaveText("준비")
  await expect(page.getByText("논리 단계 0", { exact: true })).toBeVisible()
})

test("changing the seed does not affect the running session until reset", async ({
  page,
}) => {
  await page.goto("/lab")
  const fingerprint = await page.getByTestId("viz-fingerprint").textContent()
  await page.getByTestId("seed-input").fill("12345")
  await page.getByTestId("seed-input").press("Enter")
  await expect(page.getByText("설정이 변경되었습니다")).toBeVisible()
  await expect(page.getByTestId("viz-fingerprint")).toHaveText(
    fingerprint ?? ""
  )
  await page.getByTestId("reset-button").click()
  await expect(page.getByTestId("viz-fingerprint")).not.toHaveText(
    fingerprint ?? ""
  )
})
