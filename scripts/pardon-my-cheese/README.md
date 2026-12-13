# Pardon My Cheese generator

Builds `src/content/stuff/pardon-my-cheese.html` (live at `/building/stuff/pardon-my-cheese`).
The page is generated: edit the files here, not the HTML in `src/content/stuff/`.

Needs Node and Python 3 with `colour-science` (`pip install colour-science`); `build.js` runs `iscc/iscc.py` and stops if it fails.

```bash
node scripts/pardon-my-cheese/build.js        # rewrites the Stuff page
npm run stuff:shots -- pardon-my-cheese   # then refresh its thumbnail
```

- `raw.json` — the 111 cheeses: `[name, origin, milk, hex, popularity, note]`. Hex is a picked typical inside color; popularity is an estimated 0–100 index (see the page's notes).
- `template.html` — the page; `build.js` swaps `/*DATA*/null` for the computed data.
- `build.js` — computes each color's official US color name and Munsell chroma (via `iscc/`), the CIE whiteness "bedsheet" test, its nearest Pantone TCX color (CIEDE2000), and the USDA pounds-weighted average cheese color. USDA figures are 2025 per-capita consumption by type, hard-coded in `build.js` from ERS "Per capita consumption of selected cheese varieties (annual)".
- The official line: in the ISCC-NBS color dictionary (NBS Special Publication 440, 1976), light yellowish colors are "yellowish white" below Munsell chroma 2 and "pale yellow" from 2 up. A cheese is white if the last word of its official name is "white". The chart's x axis is chroma (log scale) and the line is drawn at `OLINE` = 2; `build.js` stops if the names ever stop splitting cleanly there. Cheeses near 2 are toss-ups: a step or two in the picked RGB can flip them. (Earlier versions used a yellow % and then a distance-from-white score with a made-up 50 line; both were replaced.)
- `iscc/` — `iscc.py` (sRGB → Munsell with colour-science → ISCC-NBS block) and the block tables from the munsellinterpol R package (GPL ≥ 3). See `iscc/NOTICE.md`.
- Per-cheese pounds: `GROUP_OF` in `build.js` maps each cheese to the USDA group it's counted in. Most cheeses share a group total, and the popup says so. Cottage cheese (2.6 lb, 2025) comes from USDA's dairy consumption release, not the variety table.
- `FACTS` in `build.js` holds the optional one-line fact shown in a cheese's popup. Only add one when it's checked; the beta-carotene (goat/sheep/buffalo), Comté season and Stilton facts were checked against published sources on 2026-12-12.
- The bedsheet test is CIE whiteness (CIE 15, D65/2°): a color is white only if 40 < W < 5Y − 280 and −4 < Tw < 2. It weighs lightness and tint too, so on the chroma axis it's a band (where it flips), not a line. Team names and their easter-egg hover names live in `TEAMS` at the top of `build.js`.
- `FLAG_CODES` in `build.js` maps each origin to flag emoji for the popup; regions with no single flag (Levant, Balkans, Latin America) get none, and an origin missing from the map stops the build. The chart's "Show only Italian cheeses" toggle is a running joke from the show.
- `pantone-tcx.json` — 2,800 Pantone TCX names, codes and screen hex values, extracted from the `pantone-tcx` npm package v2.2.4 (ISC License, © 2025 Pedro Duque).

## Later: hot-or-not voting (not built)

Doug's idea: show one color swatch at a time with no cheese name, and visitors vote "yellow" or "white". Each color's verdict becomes the crowd's majority. Needs a database (a Supabase table for votes plus an API route with rate limiting), so it waits until that's worth building.
