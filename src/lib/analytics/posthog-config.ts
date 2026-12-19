/**
 * PostHog settings shared by the site's provider (providers/posthog.ts) and the
 * loader injected into /building/stuff pages (src/lib/stuff.ts).
 *
 * Events go through PostHog's managed reverse proxy on t.doug.is, so ad
 * blockers that block *.posthog.com don't drop them. ui_host must still be the
 * real PostHog app, or links PostHog builds (toolbar, replay URLs) point at
 * the proxy and break.
 */
export const POSTHOG_PROXY_HOST = "https://t.doug.is"
export const POSTHOG_UI_HOST = "https://us.posthog.com"

/** The ingest host: NEXT_PUBLIC_POSTHOG_HOST if set, else the proxy. */
export function posthogApiHost(): string {
	return process.env.NEXT_PUBLIC_POSTHOG_HOST || POSTHOG_PROXY_HOST
}

/**
 * Capture Core Web Vitals (LCP, INP, CLS, FCP) as $web_vitals events.
 * A boolean here overrides PostHog's project toggle (posthog-js 1.256), so
 * `false` would keep vitals off whatever the project setting says.
 * network_timing only feeds session replay, which is off.
 */
export const POSTHOG_CAPTURE_PERFORMANCE = {
	web_vitals: true,
	network_timing: false,
}
