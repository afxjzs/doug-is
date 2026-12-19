import { expect, test, type Page } from "@playwright/test"
import { gunzipSync } from "zlib"

/**
 * Pages report Core Web Vitals to PostHog as `$web_vitals` events.
 *
 * Both PostHog setups are covered: the React provider on the main site and the
 * loader injected into /building/stuff pages. PostHog is the outside world
 * here: its scripts load for real (from the proxy), but every request that
 * would send data is caught, decoded, and answered locally, so nothing reaches
 * the real project.
 *
 * Run against a running ./start.sh:
 *   npx playwright test e2e-tests/posthog-web-vitals.spec.ts --project=chromium
 */

const POSTHOG = /^https:\/\/(t\.doug\.is|[a-z-]+\.i\.posthog\.com)\//

// posthog-js drops every event from a browser it thinks is a bot, and it reads
// navigator.webdriver (true under Playwright) and the user agent. Look like a
// real visitor, or the test sees nothing and proves nothing.
test.use({
	userAgent:
		"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
})
test.beforeEach(async ({ page }) => {
	await page.addInitScript(() => {
		Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false })
	})
})

/** Decode a posthog-js send: gzip, base64, or plain JSON. */
function decode(body: Buffer): string {
	if (body[0] === 0x1f && body[1] === 0x8b) return gunzipSync(body).toString("utf8")
	const text = body.toString("utf8")
	const data = new URLSearchParams(text).get("data")
	return data ? Buffer.from(data, "base64").toString("utf8") : text
}

/** Catch PostHog data requests and collect the event names they carry. */
async function captureEvents(page: Page): Promise<string[]> {
	const events: string[] = []
	await page.route(POSTHOG, async (route) => {
		const url = new URL(route.request().url())
		if (url.pathname.startsWith("/static/")) return route.continue()
		const body = route.request().postDataBuffer()
		if (body) {
			const names = decode(body).match(/"event"\s*:\s*"[^"]+"/g) ?? []
			for (const n of names) events.push(n.replace(/^"event"\s*:\s*"|"$/g, ""))
		}
		return route.fulfill({ status: 200, contentType: "application/json", body: '{"status":1}' })
	})
	return events
}

for (const path of ["/building", "/building/stuff/nfl-calendar"]) {
	test(`${path} sends a $web_vitals event`, async ({ page }) => {
		const events = await captureEvents(page)
		await page.goto(path)
		// INP needs an interaction; clicking empty space is enough.
		await page.mouse.click(5, 5)

		// Vitals are sent 5 s after the first metric at most, then batched.
		await expect.poll(() => events, { timeout: 20_000 }).toContain("$web_vitals")
	})
}
