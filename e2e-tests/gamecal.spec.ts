import { expect, test } from "@playwright/test"

/**
 * /building/stuff/gamecal: the write-up for GameCal (https://gamecal.afx.cc, project gamecal on
 * nexus). The page is static: screenshots and links, nothing fetched from GameCal itself.
 *
 * Run against a running ./start.sh:
 *   npx playwright test e2e-tests/gamecal.spec.ts --project=chromium
 */

const PAGE = "/building/stuff/gamecal"

test("the stuff index lists GameCal with its screenshot card", async ({ page }) => {
	await page.goto("/building/stuff")
	const card = page.getByRole("link", { name: /GameCal/ })
	await expect(card).toHaveAttribute("href", PAGE)
	const img = card.getByRole("img")
	await expect(img).toHaveAttribute("alt", /GameCal/)
	// The committed screenshot, not the generated OG fallback.
	await expect(img).toHaveAttribute("src", /images%2Fstuff%2Fgamecal\.png|images\/stuff\/gamecal\.png/)
})

test("the page shows its screenshots and sends people to GameCal", async ({ page }) => {
	const errors: string[] = []
	page.on("pageerror", (e) => errors.push(String(e)))
	const res = await page.goto(PAGE)
	expect(res?.status()).toBe(200)

	const shots = page.locator("main img")
	await expect(shots).not.toHaveCount(0)
	for (const shot of await shots.all()) {
		await shot.scrollIntoViewIfNeeded()
		// A broken src still renders an <img>; only a loaded one has a width.
		await expect.poll(() => shot.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBeGreaterThan(0)
	}

	await expect(page.getByRole("link", { name: "Open GameCal" })).toHaveAttribute("href", "https://gamecal.afx.cc/")
	expect(errors).toEqual([])
})
