/**
 * PostHog hosts, shared by the site's provider (providers/posthog.ts) and the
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
