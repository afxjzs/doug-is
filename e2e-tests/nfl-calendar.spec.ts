import { expect, test } from "@playwright/test"

/**
 * /building/stuff/nfl-calendar: the subscribe page for the NFL standalone-games feed.
 * The feed lives on nexus (https://afx.cc/cal/nfl.ics, project nfl-standalone-cal) and the
 * page reads it in the browser. Only that outside feed is faked here.
 *
 * Run against a running ./start.sh:
 *   npx playwright test e2e-tests/nfl-calendar.spec.ts --project=chromium
 */

const PAGE = "/building/stuff/nfl-calendar"
const FEED = "https://afx.cc/cal/nfl.ics"

const event = (uid: string, start: string, summary: string, location: string) =>
	[
		"BEGIN:VEVENT",
		`UID:${uid}@nfl-standalone-cal`,
		`DTSTART;TZID=America/Los_Angeles:${start}`,
		"DTEND;TZID=America/Los_Angeles:20261213T205000",
		`SUMMARY:${summary}`,
		`LOCATION:${location}`,
		"END:VEVENT",
	].join("\r\n")

const FIXTURE = [
	"BEGIN:VCALENDAR",
	"VERSION:2.0",
	event("espn-1", "20261213T172000", "Buffalo Bills at Green Bay Packers (NBC)", "Lambeau Field\\, Green Bay\\, WI"),
	event("espn-2", "20270214T153000", "Super Bowl LXI: TBD at TBD (ESPN\\, ABC)", "SoFi Stadium\\, Inglewood\\, CA"),
	"END:VCALENDAR",
	"",
].join("\r\n")

test("shows the feed URL to subscribe to", async ({ page }) => {
	await page.route(FEED, (r) => r.fulfill({ status: 200, contentType: "text/calendar", body: FIXTURE }))
	await page.goto(PAGE)
	await expect(page.getByText(FEED, { exact: true })).toBeVisible()
	await expect(page.getByRole("link", { name: /apple calendar/i })).toHaveAttribute("href", "webcal://afx.cc/cal/nfl.ics")
})

test("lists the upcoming games from the live feed, in Pacific time", async ({ page }) => {
	await page.route(FEED, (r) => r.fulfill({ status: 200, contentType: "text/calendar", body: FIXTURE }))
	await page.goto(PAGE)
	const games = page.getByRole("list", { name: "Upcoming standalone games" }).getByRole("listitem")
	await expect(games).toHaveCount(2)
	await expect(games.nth(0)).toContainText("Buffalo Bills at Green Bay Packers")
	await expect(games.nth(0)).toContainText("Sun, Dec 13")
	await expect(games.nth(0)).toContainText("5:20 PM PT")
	await expect(games.nth(0)).toContainText("NBC")
	await expect(games.nth(0)).toContainText("Lambeau Field, Green Bay, WI")
	await expect(games.nth(1)).toContainText("Super Bowl LXI")
	await expect(games.nth(1)).toContainText("3:30 PM PT")
})

test("says so plainly when the feed can't be loaded", async ({ page }) => {
	await page.route(FEED, (r) => r.fulfill({ status: 502, body: "bad gateway" }))
	await page.goto(PAGE)
	await expect(page.getByRole("alert").filter({ hasText: /couldn.t load/i })).toBeVisible()})
