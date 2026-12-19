/**
 * "Stuff" — standalone, self-contained HTML one-offs hosted under
 * /building/stuff/<name>. Each file in src/content/stuff/<name>.html is served
 * as-is (its own <html>/<head>/<style>), with only a small self-scoped nav bar
 * and the PostHog loader injected so it stays layout-less but still links back to
 * the site and reports analytics.
 *
 * Files live OUTSIDE public/ on purpose: they are served exclusively through the
 * static route handler (src/app/building/stuff/[name]/route.ts), so there is no
 * raw, nav-less backdoor URL. Both the route handler and the index page read
 * the directory at build time.
 */
import { promises as fs } from "fs"
import path from "path"
import { getSiteUrl } from "@/lib/utils/domain-detection"
import {
	POSTHOG_CAPTURE_PERFORMANCE,
	POSTHOG_UI_HOST,
	posthogApiHost,
} from "@/lib/analytics/posthog-config"

export const STUFF_DIR = path.join(process.cwd(), "src", "content", "stuff")

// Card thumbnails, captured by scripts/capture-stuff-shots.mjs and committed.
// They are not generated during `next build` — Vercel's build container has no
// browser — so they can lag behind a page that changed. Missing ones are
// reported at build time (see resolveScreenshot) rather than silently skipped.
export const STUFF_SHOT_DIR = path.join(
	process.cwd(),
	"public",
	"images",
	"stuff"
)

export interface Thing {
	slug: string
	title: string
	description: string | null
	/** Public path of the committed screenshot, or null when none exists yet. */
	screenshot: string | null
}

/**
 * Card image for a thing: its screenshot when one has been captured, otherwise
 * the generated OG card, so the grid never renders an empty tile.
 */
export function thingImageUrl(thing: Thing): string {
	return thing.screenshot ?? `/building/stuff/${thing.slug}/og`
}

async function resolveScreenshot(slug: string): Promise<string | null> {
	const file = `${slug}.png`
	try {
		await fs.access(path.join(STUFF_SHOT_DIR, file))
		return `/images/stuff/${file}`
	} catch (error: unknown) {
		if ((error as NodeJS.ErrnoException)?.code === "ENOENT") {
			// Loud, because the fallback still looks fine — nothing on the page
			// would tell you a screenshot was never captured.
			console.warn(
				`[stuff] no screenshot for "${slug}" - the card falls back to its OG ` +
					`card. Run \`npm run stuff:shots\` and commit public/images/stuff/${file}.`
			)
			return null
		}
		throw error
	}
}

function extract(html: string, regex: RegExp): string | null {
	const match = html.match(regex)
	return match ? match[1].trim() : null
}

function prettifySlug(slug: string): string {
	return slug
		.split("-")
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(" ")
}

async function readHtmlFilenames(): Promise<string[]> {
	try {
		const files = await fs.readdir(STUFF_DIR)
		return files.filter((file) => file.endsWith(".html"))
	} catch (error: unknown) {
		// Missing directory is a legitimate empty state. Anything else is a real
		// problem and must not be swallowed.
		if ((error as NodeJS.ErrnoException)?.code === "ENOENT") return []
		throw error
	}
}

export async function getStuffSlugs(): Promise<string[]> {
	const files = await readHtmlFilenames()
	return files.map((file) => file.replace(/\.html$/, ""))
}

export async function listThings(): Promise<Thing[]> {
	const files = await readHtmlFilenames()
	const things = await Promise.all(
		files.map(async (file): Promise<Thing> => {
			const slug = file.replace(/\.html$/, "")
			const html = await fs.readFile(path.join(STUFF_DIR, file), "utf8")
			return {
				slug,
				title:
					extract(html, /<title>([\s\S]*?)<\/title>/i) ?? prettifySlug(slug),
				description: extract(
					html,
					/<meta\s+name=["']description["']\s+content=["']([\s\S]*?)["']/i
				),
				screenshot: await resolveScreenshot(slug),
			}
		})
	)
	return things.sort((a, b) => a.title.localeCompare(b.title))
}

export async function readThing(slug: string): Promise<string | null> {
	// Only simple slugs — guards against path traversal even though the route is
	// statically generated from a fixed list.
	if (!/^[a-z0-9-]+$/i.test(slug)) return null
	try {
		return await fs.readFile(path.join(STUFF_DIR, `${slug}.html`), "utf8")
	} catch (error: unknown) {
		if ((error as NodeJS.ErrnoException)?.code === "ENOENT") return null
		throw error
	}
}

export interface ThingMeta {
	slug: string
	title: string
	description: string
}

const FALLBACK_DESCRIPTION = "A standalone interactive page by Doug Rogers."

function metaFromHtml(slug: string, html: string): ThingMeta {
	return {
		slug,
		title: extract(html, /<title>([\s\S]*?)<\/title>/i) ?? prettifySlug(slug),
		description:
			extract(
				html,
				/<meta\s+name=["']description["']\s+content=["']([\s\S]*?)["']/i
			) ?? FALLBACK_DESCRIPTION,
	}
}

// Title + description for one thing (used by the dynamic OG-image route).
export async function getThingMeta(slug: string): Promise<ThingMeta | null> {
	const html = await readThing(slug)
	return html === null ? null : metaFromHtml(slug, html)
}

function escapeAttr(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/"/g, "&quot;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
}

// Icons reuse the same paths as the site's SocialIcons component.
const ICON_TWITTER = `<svg viewBox="0 0 24 24"><path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z"/></svg>`
const ICON_BLUESKY = `<svg viewBox="0 0 64 57"><path d="M13.873 3.805C21.21 9.332 29.103 20.537 32 26.55v15.882c0-.338-.13.044-.41.867-1.512 4.456-7.418 21.847-20.923 7.944-7.111-7.32-3.819-14.64 9.125-16.85-7.405 1.264-15.73-.825-18.014-9.015C1.12 23.022 0 8.51 0 6.55 0-3.268 8.579-.182 13.873 3.805ZM50.127 3.805C42.79 9.332 34.897 20.537 32 26.55v15.882c0-.338.13.044.41.867 1.512 4.456 7.418 21.847 20.923 7.944 7.111-7.32 3.819-14.64-9.125-16.85 7.405 1.264 15.73-.825 18.014-9.015C62.88 23.022 64 8.51 64 6.55c0-9.818-8.578-6.732-13.873-2.745Z"/></svg>`
const ICON_LINKEDIN = `<svg viewBox="0 0 24 24"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>`

// Self-scoped so it can never collide with the hosted document's own CSS: every
// rule is namespaced under .dougis-stuff-nav, and we never style bare elements
// (a, body, nav, ...). The bar inherits the document's own background and text
// color so it blends into each page; the divider is a neutral gray that reads on
// both light and dark pages.
const NAV_STYLE = `<style id="dougis-stuff-nav-style">
.dougis-stuff-nav{position:sticky;top:0;z-index:2147483647;display:flex;flex-wrap:wrap;justify-content:space-between;
gap:10px 16px;align-items:center;margin:0;padding:11px 18px;width:100%;box-sizing:border-box;
background-color:inherit;color:inherit;border-bottom:1px solid rgba(128,128,128,.22);font-size:13px;line-height:1;
font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
.dougis-stuff-nav .dougis-stuff-links,.dougis-stuff-nav .dougis-stuff-share{display:flex;gap:14px;align-items:center}
.dougis-stuff-nav a{color:inherit;text-decoration:none;font-weight:600;letter-spacing:.01em;background:none;opacity:.7;display:inline-flex;align-items:center}
.dougis-stuff-nav a:hover{opacity:1}
.dougis-stuff-nav .dougis-stuff-links a:hover{text-decoration:underline}
.dougis-stuff-nav .dougis-sep{opacity:.3;font-weight:400}
.dougis-stuff-nav .dougis-copy{font:inherit;color:inherit;background:none;border:0;cursor:pointer;padding:0;opacity:.7;font-weight:600;letter-spacing:.01em}
.dougis-stuff-nav .dougis-copy:hover{opacity:1}
.dougis-stuff-nav svg{width:16px;height:16px;display:block;fill:currentColor}
</style>`

// PostHog lives in the React tree (src/app/layout.tsx -> ClientAnalyticsWrapper),
// which these standalone documents never enter: the route handler returns their
// HTML directly, bypassing every layout. So the loader is injected here instead,
// and every hosted page reports with zero per-file work — same contract as the
// nav bar and the social cards.
//
// Settings mirror src/lib/analytics/providers/posthog.ts so a "stuff" page and the
// rest of the site behave identically: no session recording, no autocapture, DNT
// respected. capture_pageview is off there because the SPA fires it on navigation;
// here the document loads once, so we fire it explicitly below.
const POSTHOG_SNIPPET = `!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagPayload isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);`

export function buildAnalytics(slug: string): string {
	const key = process.env.NEXT_PUBLIC_POSTHOG_KEY
	const host = posthogApiHost()

	// A missing key must be loud at build time. Silently shipping a page that
	// never reports is exactly the failure that goes unnoticed for months.
	if (!key) {
		console.warn(
			`[stuff] NEXT_PUBLIC_POSTHOG_KEY is not set - "${slug}" will be served without analytics.`
		)
		return `<!-- doug.is: analytics disabled, NEXT_PUBLIC_POSTHOG_KEY missing at build time -->`
	}

	const config = {
		api_host: host,
		ui_host: POSTHOG_UI_HOST,
		defaults: "2025-05-24",
		person_profiles: "always",
		capture_pageview: false,
		capture_pageleave: true,
		disable_session_recording: true,
		respect_dnt: true,
		autocapture: false,
		capture_performance: POSTHOG_CAPTURE_PERFORMANCE,
	}
	// The slug rides along so these one-offs can be told apart in PostHog.
	const props = { page_type: "stuff", stuff_slug: slug }
	return (
		`<script id="dougis-stuff-analytics">` +
		POSTHOG_SNIPPET +
		`posthog.init(${JSON.stringify(key)},${JSON.stringify(config)});` +
		`posthog.capture("$pageview",${JSON.stringify(props)});` +
		`</script>`
	)
}

function buildSocialMeta(meta: ThingMeta, pageUrl: string, ogImage: string): string {
	const t = escapeAttr(meta.title)
	const d = escapeAttr(meta.description)
	return (
		`<meta property="og:type" content="article">` +
		`<meta property="og:site_name" content="doug.is">` +
		`<meta property="og:title" content="${t}">` +
		`<meta property="og:description" content="${d}">` +
		`<meta property="og:url" content="${escapeAttr(pageUrl)}">` +
		`<meta property="og:image" content="${escapeAttr(ogImage)}">` +
		`<meta property="og:image:width" content="1200">` +
		`<meta property="og:image:height" content="630">` +
		`<meta name="twitter:card" content="summary_large_image">` +
		`<meta name="twitter:title" content="${t}">` +
		`<meta name="twitter:description" content="${d}">` +
		`<meta name="twitter:image" content="${escapeAttr(ogImage)}">` +
		`<meta name="twitter:creator" content="@doug__is">`
	)
}

function buildNav(pageUrl: string, title: string): string {
	const tweet = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
		title
	)}&url=${encodeURIComponent(pageUrl)}`
	const bsky = `https://bsky.app/intent/compose?text=${encodeURIComponent(
		`${title} ${pageUrl}`
	)}`
	const linkedin = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
		pageUrl
	)}`
	const copyScript =
		`<script>(function(){var b=document.querySelector('.dougis-stuff-nav .dougis-copy');` +
		`if(!b||!navigator.clipboard)return;b.addEventListener('click',function(){` +
		`navigator.clipboard.writeText(b.getAttribute('data-url')).then(function(){` +
		`var o=b.textContent;b.textContent='Copied!';setTimeout(function(){b.textContent=o;},1500);});});})();</script>`
	return (
		`<nav class="dougis-stuff-nav" role="navigation" aria-label="doug.is">` +
		`<span class="dougis-stuff-links">` +
		`<a href="/">← doug.is</a><span class="dougis-sep">/</span><a href="/building/stuff">All stuff</a>` +
		`</span>` +
		`<span class="dougis-stuff-share">` +
		`<button type="button" class="dougis-copy" data-url="${escapeAttr(
			pageUrl
		)}" aria-label="Copy link">Copy link</button>` +
		`<a class="dougis-share-link" href="${escapeAttr(
			tweet
		)}" target="_blank" rel="noopener noreferrer" aria-label="Share on Twitter">${ICON_TWITTER}</a>` +
		`<a class="dougis-share-link" href="${escapeAttr(
			bsky
		)}" target="_blank" rel="noopener noreferrer" aria-label="Share on Bluesky">${ICON_BLUESKY}</a>` +
		`<a class="dougis-share-link" href="${escapeAttr(
			linkedin
		)}" target="_blank" rel="noopener noreferrer" aria-label="Share on LinkedIn">${ICON_LINKEDIN}</a>` +
		`</span></nav>${copyScript}`
	)
}

/**
 * Decorates a hosted standalone document for serving: injects the scoped style
 * and (unless the file already declares its own og:title) auto-generated
 * OpenGraph/Twitter meta into <head>, and the in-style back-nav + share bar as
 * the first child of <body>. Everything is derived from the document itself, so
 * the whole pipeline runs with zero per-file work — drop a file in and it gets
 * the nav, social cards, and share buttons automatically.
 */
export function decorateThing(html: string, slug: string): string {
	const meta = metaFromHtml(slug, html)
	const origin = getSiteUrl().replace(/\/$/, "")
	const pageUrl = `${origin}/building/stuff/${slug}`
	const ogImage = `${pageUrl}/og`
	// Respect a file that manages its own social tags.
	const hasOwnSocial = /property=["']og:title["']/i.test(html)
	const head =
		NAV_STYLE +
		(hasOwnSocial ? "" : buildSocialMeta(meta, pageUrl, ogImage)) +
		buildAnalytics(slug)
	const body = buildNav(pageUrl, meta.title)

	let out = html
	out = /<\/head>/i.test(out)
		? out.replace(/<\/head>/i, `${head}</head>`)
		: head + out
	out = /<body[^>]*>/i.test(out)
		? out.replace(/(<body[^>]*>)/i, `$1${body}`)
		: body + out
	return out
}
