# Pardon My Cheese generator

Builds `src/content/stuff/pardon-my-cheese.html` (live at `/building/stuff/pardon-my-cheese`).
The page is generated: edit the files here, not the HTML in `src/content/stuff/`.

```bash
node scripts/pardon-my-cheese/build.js        # rewrites the Stuff page
npm run stuff:shots -- pardon-my-cheese   # then refresh its thumbnail
```

- `raw.json` — the 111 cheeses: `[name, origin, milk, hex, popularity, note]`. Hex is a picked typical inside color; popularity is an estimated 0–100 index (see the page's notes).
- `template.html` — the page; `build.js` swaps `/*DATA*/null` for the computed data.
- `build.js` — computes each cheese's non-white score (CIELAB distance from #FFFFFF, scaled so #FFFF00 = 100; it replaced an earlier yellow % that put brown Brunost near white), its nearest Pantone TCX color (CIEDE2000), and the USDA pounds-weighted average cheese color. Team White's line is 50: not white only once a color is at least half as far from white as pure yellow. USDA figures are 2025 per-capita consumption by type, hard-coded in `build.js` from ERS "Per capita consumption of selected cheese varieties (annual)".
- Per-cheese pounds: `GROUP_OF` in `build.js` maps each cheese to the USDA group it's counted in. Most cheeses share a group total, and the popup says so. Cottage cheese (2.6 lb, 2025) comes from USDA's dairy consumption release, not the variety table.
- `FACTS` in `build.js` holds the optional one-line fact shown in a cheese's popup. Only add one when it's checked; the beta-carotene (goat/sheep/buffalo), Comté season and Stilton facts were checked against published sources on 2026-12-12.
- Team Yellow's line is the CIE whiteness test (CIE 15, D65/2°): a color is white only if 40 < W < 5Y − 280 and −4 < Tw < 2. `build.js` checks that it splits the cheeses cleanly on the non-white axis and draws the line between the two groups; it stops with an error if they overlap. Team names and their easter-egg hover names live in `TEAMS` at the top of `build.js`.
- `FLAG_CODES` in `build.js` maps each origin to flag emoji for the popup; regions with no single flag (Levant, Balkans, Latin America) get none, and an origin missing from the map stops the build. The chart's "Show only Italian cheeses" toggle is a running joke from the show.
- `pantone-tcx.json` — 2,800 Pantone TCX names, codes and screen hex values, extracted from the `pantone-tcx` npm package v2.2.4 (ISC License, © 2025 Pedro Duque).

## Later: hot-or-not voting (not built)

Doug's idea: show one color swatch at a time with no cheese name, and visitors vote "yellow" or "white". Each color's verdict becomes the crowd's majority. Needs a database (a Supabase table for votes plus an API route with rate limiting), so it waits until that's worth building.
