import { expect, test } from "@playwright/test"

test.describe("direct navigation", () => {
  const routes: [string, RegExp][] = [
    ["/", /관찰하고, 측정하고, 재현하는/],
    ["/lab", /정렬 실험실/],
    ["/lab?tab=benchmark", /정렬 실험실/],
    ["/algorithms", /^알고리즘$/],
    ["/algorithms/merge", /Merge Sort · 병합 정렬/],
    ["/history", /실험 기록/],
    ["/about", /AlgoLab 소개/],
  ]
  for (const [path, heading] of routes) {
    test(`renders ${path} on direct load and refresh`, async ({ page }) => {
      await page.goto(path)
      await expect(
        page.getByRole("heading", { level: 1, name: heading })
      ).toBeVisible()
      await page.reload()
      await expect(
        page.getByRole("heading", { level: 1, name: heading })
      ).toBeVisible()
    })
  }

  test("unknown routes and algorithms show a not-found page", async ({
    page,
  }) => {
    await page.goto("/does-not-exist")
    await expect(
      page.getByRole("heading", { name: "페이지를 찾을 수 없습니다" })
    ).toBeVisible()
    await page.goto("/algorithms/bogo")
    await expect(
      page.getByRole("heading", { name: "페이지를 찾을 수 없습니다" })
    ).toBeVisible()
  })

  test("header navigation works client-side", async ({ page }) => {
    await page.goto("/")
    await page.getByTestId("cta-lab").click()
    await expect(page).toHaveURL(/\/lab$/)
    await page
      .getByRole("navigation", { name: "주요 메뉴" })
      .getByRole("link", { name: "알고리즘" })
      .click()
    await expect(
      page.getByRole("heading", { level: 1, name: "알고리즘" })
    ).toBeVisible()
    await page.getByRole("link", { name: /Heap Sort/ }).click()
    await expect(page).toHaveURL(/\/algorithms\/heap$/)
  })
})

test.describe("initial HTML", () => {
  test.use({ javaScriptEnabled: false })

  test("omits loading text before the app starts", async ({ page }) => {
    await page.goto("/")
    await expect(page.locator("#root")).toBeAttached()
    await expect(
      page.getByText("페이지를 불러오는 중…", { exact: true })
    ).toHaveCount(0)
  })
})

test("shows loading feedback during slow navigation", async ({ page }) => {
  await page.goto("/")
  const loading = page.getByRole("status").filter({ hasText: "불러오는 중" })
  let resumeAbout!: () => void
  const aboutHeld = new Promise<void>((resolve) => {
    resumeAbout = resolve
  })
  await page.route(/\/assets\/about-[^/]+\.js$/, async (route) => {
    await aboutHeld
    await route.continue()
  })
  try {
    await page.getByRole("link", { name: "소개", exact: true }).click()
    await expect(loading).toBeVisible()
    await expect(
      page.getByRole("navigation", { name: "주요 메뉴" })
    ).toBeVisible()
  } finally {
    resumeAbout()
  }
  await expect(
    page.getByRole("heading", { name: "AlgoLab 소개" })
  ).toBeVisible()
  await expect(loading).toHaveCount(0)
  await expect(page.locator("#main > :first-child")).toHaveCSS(
    "animation-name",
    "page-enter"
  )
  await page.emulateMedia({ reducedMotion: "reduce" })
  await expect(page.locator("#main > :first-child")).toHaveCSS(
    "animation-name",
    "none"
  )
})
