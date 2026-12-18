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

test("sorting tones follow playback only while sound is enabled", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (when) {
      const root = document.documentElement
      root.dataset.tones = String(Number(root.dataset.tones ?? 0) + 1)
      root.dataset.pitch = String(this.frequency.value)
      start.call(this, when)
    }
  })
  await page.goto("/lab")
  const sound = page.getByRole("button", { name: "정렬 소리" })
  const step = page.getByTestId("step-button")
  const root = page.locator("html")

  await expect(sound).toHaveAttribute("aria-pressed", "false")
  await step.click()
  await step.click()
  await expect(root).not.toHaveAttribute("data-tones")
  await page.getByTestId("reset-button").click()
  await sound.click()
  await expect(sound).toHaveAttribute("aria-pressed", "true")
  await step.click()
  await step.click()
  await expect(root).toHaveAttribute("data-tones", /[1-9]/)
  const pitch = Number(await root.getAttribute("data-pitch"))
  expect(pitch).toBeGreaterThanOrEqual(165)
  expect(pitch).toBeLessThanOrEqual(1320)

  await page.getByTestId("play-toggle").click()
  await expect
    .poll(async () => Number(await root.getAttribute("data-tones")))
    .toBeGreaterThan(4)
  await sound.click()
  await expect(sound).toHaveAttribute("aria-pressed", "false")
  const mutedCount = await root.getAttribute("data-tones")
  await page.getByRole("button", { name: "끝까지" }).click()
  await expect(root).toHaveAttribute("data-tones", mutedCount ?? "")
})

test("plays one ascending tone per sorted bar for each completed panel", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const pitches: number[] = []
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (when) {
      pitches.push(this.frequency.value)
      document.documentElement.dataset.pitches = JSON.stringify(pitches)
      start.call(this, when)
    }
  })
  await page.goto("/lab")
  const canvasLabel = await page
    .getByTestId("sort-pane-0")
    .getByRole("img")
    .getAttribute("aria-label")
  const size = Number(canvasLabel?.match(/원소 (\d+)개/)?.[1])
  expect(size).toBeGreaterThan(0)
  await page.getByRole("button", { name: "정렬 소리" }).click()
  await page.getByRole("button", { name: "끝까지" }).click()
  await expect
    .poll(async () => {
      const pitches: number[] = JSON.parse(
        (await page.locator("html").getAttribute("data-pitches")) ?? "[]"
      )
      expect(pitches).toEqual([...pitches].sort((a, b) => a - b))
      return pitches.length
    })
    .toBe(size * 2)
})
