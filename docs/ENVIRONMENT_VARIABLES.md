# Environment Variables

This document outlines the environment variables required for the doug.is website.

## Analytics Configuration

### PostHog Analytics

PostHog is used for comprehensive event tracking and user analytics.

**Required Variables:**
```bash
NEXT_PUBLIC_POSTHOG_KEY=your_posthog_project_api_key
NEXT_PUBLIC_POSTHOG_HOST=https://t.doug.is  # Optional: defaults to the t.doug.is reverse proxy
```

Events go through PostHog's managed reverse proxy at `t.doug.is`, so ad blockers that block `*.posthog.com` don't drop them. The proxy is set up in PostHog under Organization settings → Proxy. Both PostHog setups (the site provider and the `/building/stuff` loader) take their hosts from `src/lib/analytics/posthog-config.ts`, which also sets `ui_host` to `https://us.posthog.com` so PostHog's own links still open the PostHog app. If `NEXT_PUBLIC_POSTHOG_HOST` is set, it wins over the proxy default.



**Setup Instructions:**
1. Create a PostHog account at https://posthog.com
2. Create a new project
3. Copy the Project API Key from your project settings
4. Add the key to your environment variables
5. Optionally set a custom PostHog host if using self-hosted or EU cloud

**Privacy Configuration:**
The PostHog implementation includes privacy-friendly defaults:
- Session recording disabled
- Console log recording disabled  
- Respects Do Not Track headers
- Autocapture off; pageviews and events are sent by hand
- Person profiles for every visitor (`person_profiles: "always"`)
- No default opt-out (users can opt-out if needed)

**Web vitals:** both setups send Core Web Vitals (LCP, INP, CLS, FCP) as `$web_vitals` events, set by `POSTHOG_CAPTURE_PERFORMANCE` in `src/lib/analytics/posthog-config.ts`. The code setting overrides PostHog's project toggle. posthog-js sends nothing from a browser it takes for a bot (`navigator.webdriver`, headless user agents), so `e2e-tests/posthog-web-vitals.spec.ts` poses as a normal visitor; run it with `npx playwright test e2e-tests/posthog-web-vitals.spec.ts --project=chromium` against a running `./start.sh`.

### Vercel Analytics

Vercel Analytics is automatically configured and requires no additional environment variables.

## Supabase Configuration

### Database Connection

**Required Variables:**
```bash
# Local development database (Supabase CLI + Docker)
NEXT_PUBLIC_SUPABASE_URL_LOCAL=http://127.0.0.1:54331
NEXT_PUBLIC_SUPABASE_ANON_KEY_LOCAL=your_local_anon_key
SUPABASE_SERVICE_ROLE_KEY_LOCAL=your_local_service_role_key

# Hosted production database
NEXT_PUBLIC_SUPABASE_URL=your_production_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_production_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_production_supabase_service_role_key
```

## Deployment

### Local Development

1. Copy `.env.local.example` to `.env.local` (if it exists)
2. Start local Supabase (`supabase start`) and set local env values
3. Keep production vars in `.env.local` for fallback only
4. Restart your development server

### Production (Vercel)

1. Add environment variables in your Vercel dashboard
2. Go to Project Settings → Environment Variables
3. Add each variable with appropriate scope (Production, Preview, Development)

## Security Notes

- Never commit actual environment variables to version control
- Use different keys for development and production environments
- Regularly rotate sensitive keys like service role keys
- PostHog API keys are safe to expose client-side (they're prefixed with NEXT_PUBLIC_) 
- Do not run destructive reset commands against production (`--linked` / hosted project)