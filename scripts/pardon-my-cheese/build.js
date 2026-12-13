// Pardon My Cheese generator. Builds the cheese verdict page: the official
// US color name (ISCC-NBS) and Munsell chroma for every color, the CIE
// whiteness ("bedsheet") test, nearest Pantone TCX, and the USDA
// pounds-weighted average color, then fills template.html.
const fs = require("fs");
const { execFileSync } = require("child_process");
const path = require("path");
const DIR = __dirname;
const PANTONE = JSON.parse(fs.readFileSync(path.join(DIR, "pantone-tcx.json"), "utf8"));
// Default output is the live Stuff page; pass a path to write somewhere else.
const OUT = process.argv[2] || path.join(DIR, "..", "..", "src", "content", "stuff", "pardon-my-cheese.html");

// Cheese list: [name, origin, milk, hex, popularity, note]
const RAW = JSON.parse(fs.readFileSync(path.join(DIR, "raw.json"), "utf8"));
if (RAW.length !== 111) throw new Error(`expected 111 cheeses, got ${RAW.length}`);

// ---- color math -----------------------------------------------------------
const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
function rgb(hex) { return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); }
function lab(hex) {
  const [r, g, b] = rgb(hex).map(lin);
  const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, Y = 0.2126 * r + 0.7152 * g + 0.0722 * b, Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
const finv = t => t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787;
function labToHex([L, a, b]) {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const X = finv(fx) * 0.95047, Y = finv(fy), Z = finv(fz) * 1.08883;
  const lr = 3.2406 * X - 1.5372 * Y - 0.4986 * Z, lg = -0.9689 * X + 1.8758 * Y + 0.0415 * Z, lb = 0.0557 * X - 0.2040 * Y + 1.0570 * Z;
  const g = v => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)));
  return "#" + [lr, lg, lb].map(g).map(v => v.toString(16).padStart(2, "0")).join("").toUpperCase();
}
function de2000(l1, l2) {
  const [L1, a1, b1] = l1, [L2, a2, b2] = l2, rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cb = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1, a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const h = (b, a) => { if (b === 0 && a === 0) return 0; const x = Math.atan2(b, a) / rad; return x < 0 ? x + 360 : x; };
  const h1 = h(b1, a1p), h2 = h(b2, a2p);
  const dL = L2 - L1, dC = C2p - C1p;
  let dh = 0; if (C1p * C2p) { dh = h2 - h1; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360; }
  const dH = 2 * Math.sqrt(C1p * C2p) * Math.sin(dh / 2 * rad);
  const Lb = (L1 + L2) / 2, Cbp = (C1p + C2p) / 2;
  let hb = h1 + h2; if (C1p * C2p) { if (Math.abs(h1 - h2) > 180) hb += h1 + h2 < 360 ? 360 : -360; hb /= 2; }
  const T = 1 - 0.17 * Math.cos((hb - 30) * rad) + 0.24 * Math.cos(2 * hb * rad) + 0.32 * Math.cos((3 * hb + 6) * rad) - 0.2 * Math.cos((4 * hb - 63) * rad);
  const dth = 30 * Math.exp(-(((hb - 275) / 25) ** 2)), RC = 2 * Math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7));
  const SL = 1 + 0.015 * (Lb - 50) ** 2 / Math.sqrt(20 + (Lb - 50) ** 2), SC = 1 + 0.045 * Cbp, SH = 1 + 0.015 * Cbp * T;
  const RT = -Math.sin(2 * dth * rad) * RC;
  return Math.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH));
}

const PLAB = PANTONE.map(p => ({ ...p, L: lab(p.h) }));
function nearestPantone(L) {
  let best = null, bd = Infinity;
  for (const p of PLAB) { const d = de2000(L, p.L); if (d < bd) { bd = d; best = p; } }
  return { name: best.n, code: best.c, hex: best.h, de: Math.round(bd * 10) / 10 };
}


// Team names, plus the easter-egg name that shows when you hover or tap one.
const TEAMS = {
  yellow: { name: "Team Yellow", egg: "Team Glenn Tape Watch" },
  white: { name: "Team White", egg: "Team Mark Wahlberg" },
};
// The official line: in the ISCC-NBS color dictionary, light yellow-ish
// colors are "yellowish white" below Munsell chroma 2 and "pale yellow" from
// 2 up (System_ISCC-NBS.txt, blocks 92 and 89). The verdict for each color
// comes from its block name; OLINE is only where the line is drawn, and the
// build checks that the names really split there.
const OLINE = 2;

// The bedsheet test: CIE whiteness (CIE 15, 1986/2004), D65 / 2-degree.
// A color counts as "a white" only if 40 < W < 5Y - 280 and -4 < Tw < 2.
// Anything outside those limits is not white.
function cieWhite(hex) {
  const [r, g, b] = rgb(hex).map(lin);
  const X = 0.4124 * r + 0.3576 * g + 0.1805 * b, Y = 0.2126 * r + 0.7152 * g + 0.0722 * b, Z = 0.0193 * r + 0.1192 * g + 0.9505 * b;
  const x = X / (X + Y + Z), y = Y / (X + Y + Z), xn = 0.3127, yn = 0.3290, Yp = Y * 100;
  const W = Yp + 800 * (xn - x) + 1700 * (yn - y), T = 1000 * (xn - x) - 650 * (yn - y);
  return { W: Math.round(W * 10) / 10, T: Math.round(T * 10) / 10, white: W > 40 && W < 5 * Yp - 280 && T > -4 && T < 2 };
}
if (!cieWhite("#FFFFFF").white || cieWhite("#FFFF00").white) throw new Error("CIE whiteness sanity check failed");
const cheeses = RAW.map(([n, o, mk, h, p, note]) => {
  const L = lab(h);
  return { n, o, m: mk, h, p, note, rgb: rgb(h), pt: nearestPantone(L) };
});
const byName = Object.fromEntries(cheeses.map(c => [c.n, c]));
const need = n => { if (!byName[n]) throw new Error(`missing cheese ${n}`); return byName[n]; };

// ---- USDA ERS per-capita consumption, 2025 (pounds/person) -------------------
// Source: ERS "Per capita consumption of selected cheese varieties (annual)" CSV.
const WHITE_CHEDDAR = "#F7F0DA";
const avgLab = names => { const ls = names.map(n => lab(need(n).h)); return [0, 1, 2].map(i => ls.reduce((s, l) => s + l[i], 0) / ls.length); };
const USDA = [
  { k: "Mozzarella", lb: 12.849, stand: ["Mozzarella"] },
  { k: "Cheddar", lb: 10.886, stand: ["Cheddar"], cheddar: true },
  { k: "Other American (Colby, Monterey Jack)", lb: 5.167, stand: ["Colby", "Monterey Jack", "Colby Jack", "Pepper Jack"] },
  { k: "Other Italian (parmesan, provolone, ricotta, romano)", lb: 3.481, stand: ["Parmigiano-Reggiano", "Provolone", "Ricotta", "Pecorino Romano"] },
  { k: "Cream cheese & Neufchâtel", lb: 2.96, stand: ["Cream cheese", "Neufchâtel"] },
  { k: "Other cow's-milk cheese", lb: 1.51, stand: ["Gouda", "Havarti", "Brie", "Camembert", "Edam", "Gruyère", "Fontina", "Asiago"] },
  { k: "Hispanic (queso fresco, cotija, Oaxaca)", lb: 1.239, stand: ["Queso fresco", "Cotija", "Oaxaca", "Queso Chihuahua", "Panela"] },
  { k: "Swiss", lb: 0.932, stand: ["Swiss / Emmental"] },
  { k: "Muenster", lb: 0.543, stand: ["Muenster"] },
  { k: "Imported, not from cows (feta, goat, sheep)", lb: 0.332, stand: ["Feta", "Goat cheese (chèvre)", "Manchego", "Pecorino Romano", "Halloumi"] },
  { k: "Blue", lb: 0.264, stand: ["Gorgonzola", "Danish Blue", "Stilton", "Roquefort"] },
  { k: "Brick", lb: 0.005, stand: ["Brick"] },
];
const PROCESSED = [
  { k: "Processed cheese (American singles, etc.)", lb: 5.132, stand: ["American"] },
  { k: "Cheese foods and spreads", lb: 2.774, stand: ["American"] },
];
function mix(cheddarHex, withProcessed) {
  const rows = (withProcessed ? USDA.concat(PROCESSED) : USDA).map(r => {
    const L = r.cheddar ? lab(cheddarHex) : avgLab(r.stand);
    return { k: r.k, lb: r.lb, L, hex: labToHex(L) };
  });
  const tot = rows.reduce((s, r) => s + r.lb, 0);
  const L = [0, 1, 2].map(i => rows.reduce((s, r) => s + r.L[i] * r.lb, 0) / tot);
  const hex = labToHex(L);
  return { hex, rgb: rgb(hex), pt: nearestPantone(lab(hex)), tot: Math.round(tot * 100) / 100, cie: cieWhite(hex),
    rows: rows.map(({ k, lb, hex }) => ({ k, lb, hex })) };
}
const AVG = {
  "yellow|natural": mix(need("Cheddar").h, false),
  "white|natural": mix(WHITE_CHEDDAR, false),
  "yellow|processed": mix(need("Cheddar").h, true),
  "white|processed": mix(WHITE_CHEDDAR, true),
};

// ---- per-cheese pounds: which USDA group each cheese is counted in --------
const GROUP_OF = {
  "Mozzarella": ["Mozzarella", "Burrata", "Stracciatella"],
  "Cheddar": ["Cheddar", "Cheese curds"],
  "Other American (Colby, Monterey Jack)": ["Colby", "Monterey Jack", "Colby Jack", "Pepper Jack", "Dry Jack"],
  "Other Italian (parmesan, provolone, ricotta, romano)": ["Parmigiano-Reggiano", "Grana Padano", "Provolone", "Ricotta", "Asiago", "Fontina", "Taleggio", "Mascarpone", "Caciocavallo", "Scamorza", "Montasio", "Bel Paese", "Robiola"],
  "Cream cheese & Neufchâtel": ["Cream cheese", "Neufchâtel"],
  "Hispanic (queso fresco, cotija, Oaxaca)": ["Queso fresco", "Cotija", "Oaxaca", "Queso blanco", "Panela", "Queso Chihuahua"],
  "Swiss": ["Swiss / Emmental"],
  "Muenster": ["Muenster"],
  "Blue": ["Gorgonzola", "Stilton", "Danish Blue", "Cambozola", "Shropshire Blue", "Cabrales"],
  "Brick": ["Brick"],
  "Processed cheese (American singles, etc.)": ["American"],
};
const LB = Object.fromEntries(USDA.concat(PROCESSED).map(r => [r.k, r.lb]));
LB["Cottage cheese"] = 2.6; // USDA 2025 via IDFA release; not in the variety table
const groupFor = c => {
  if (c.n === "Cottage cheese") return "Cottage cheese";
  for (const [g, names] of Object.entries(GROUP_OF)) if (names.includes(c.n)) return g;
  if (!/cow/i.test(c.m)) return "Imported, not from cows (feta, goat, sheep)";
  return "Other cow's-milk cheese";
};
for (const c of cheeses) {
  const g = groupFor(c);
  if (!(g in LB)) throw new Error(`no pounds for group ${g}`);
  c.lb = { g, v: LB[g] };
}
const groupSize = {};
for (const c of cheeses) groupSize[c.lb.g] = (groupSize[c.lb.g] || 0) + 1;
for (const c of cheeses) c.lb.solo = groupSize[c.lb.g] === 1 || ["Mozzarella", "Cheddar", "Cream cheese"].includes(c.n);
for (const names of Object.values(GROUP_OF)) for (const n of names) need(n); // typo guard

// ---- fun facts (only where we have a solid one) ---------------------------
const FACTS = {
  "Pepper Jack": "The cheese that started it, picked as a yellow thing in the Pardon My Take Mount Rushmore of Yellow Things draft. Its official color name is pale yellow.",
  "Cheddar": "Cheddar's orange comes from annatto, a dye made from achiote seeds. Without it, cheddar is close to white.",
  "American": "James L. Kraft patented his process cheese in 1916. Slices came later.",
  "Mozzarella": "The original is made from water buffalo milk near Naples. Most US mozzarella is cow's milk.",
  "Mozzarella di bufala": "Buffalo milk is white because buffalo turn beta-carotene into vitamin A, leaving no yellow pigment in the milk.",
  "Goat cheese (chèvre)": "Goats turn nearly all the beta-carotene they eat into vitamin A, so goat's milk and its cheese come out white. Point Team White.",
  "Feta": "Real feta is sheep's milk, often mixed with goat's. Neither has much beta-carotene, which is why feta is so white.",
  "Comté": "Comté made from summer milk is more yellow than winter Comté, because cows on fresh grass eat more beta-carotene. Point Team Yellow.",
  "Swiss / Emmental": "The holes come from gas made by bacteria (Propionibacterium) while the cheese ages.",
  "Parmigiano-Reggiano": "Wheels must age at least 12 months before they can carry the name.",
  "Roquefort": "It has to ripen in the Combalou caves at Roquefort-sur-Soulzon in France.",
  "Stilton": "Stilton may only be made in three English counties, and the village of Stilton isn't in any of them.",
  "Mimolette": "Mimolette's orange comes from annatto. Cheese mites are left on the rind on purpose to help it age.",
  "Red Leicester": "Red Leicester gets its orange from annatto.",
  "Double Gloucester": "This is the cheese they chase down Cooper's Hill in the yearly Gloucestershire cheese-rolling race.",
  "Shropshire Blue": "Despite the name, it was first made in Scotland. Its orange is annatto.",
  "Brunost / Gjetost": "It's made from whey, boiled until the milk sugar turns to caramel. That's why it's brown.",
  "Limburger": "Its smell comes from Brevibacterium linens, a cousin of the bacteria behind foot odor.",
  "Gouda": "Named for the Dutch city of Gouda, where farmers brought it to market.",
  "Edam": "The red wax coat is mostly for export. Inside, it's pale yellow.",
  "Colby": "First made in 1885 in Colby, Wisconsin.",
  "Monterey Jack": "Named for Monterey, California, and David Jacks, who sold it widely.",
  "Halloumi": "It holds its shape on a grill or in a pan without melting.",
  "Paneer": "Made by curdling hot milk with acid, no rennet, so it doesn't melt.",
  "Cheese curds": "Fresh curds squeak against your teeth. They lose the squeak after a day or so.",
  "Oaxaca": "It's stretched into long ropes and wound into a ball like yarn.",
  "Cotija": "Named after the town of Cotija in Michoacán, Mexico.",
};
for (const n of Object.keys(FACTS)) need(n).fact = FACTS[n];

for (const c of cheeses) c.cie = cieWhite(c.h);

// ---- official color names (ISCC-NBS) -----------------------------------------
// One Python call names every color we show: cheeses, the average blends and
// their USDA rows. If it fails, the build fails.
const needHex = new Set([...cheeses.map(c => c.h), WHITE_CHEDDAR]);
for (const a of Object.values(AVG)) { needHex.add(a.hex); for (const r of a.rows) needHex.add(r.hex); }
const ISCC = JSON.parse(execFileSync("python3", ["-I", path.join(DIR, "iscc", "iscc.py")], { input: JSON.stringify([...needHex]), encoding: "utf8" }));
function official(hex) {
  const r = ISCC[hex];
  if (!r) throw new Error(`no ISCC-NBS result for ${hex}`);
  const chroma = /^N/.test(r.munsell) ? 0 : Number(r.munsell.match(/\/([0-9.]+)$/)[1]);
  if (!Number.isFinite(chroma)) throw new Error(`bad Munsell ${r.munsell} for ${hex}`);
  return { name: r.name, munsell: r.munsell, chroma: Math.round(chroma * 100) / 100, white: r.white };
}
for (const c of cheeses) { c.iscc = official(c.h); c.y = c.iscc.chroma; }
for (const a of Object.values(AVG)) { a.iscc = official(a.hex); a.y = a.iscc.chroma; for (const r of a.rows) { r.iscc = official(r.hex); r.y = r.iscc.chroma; } }

// The official names must split cleanly at OLINE, or the drawn line would lie.
const offWhiteMax = Math.max(...cheeses.filter(c => c.iscc.white).map(c => c.y));
const offNotMin = Math.min(...cheeses.filter(c => !c.iscc.white).map(c => c.y));
if (!(offWhiteMax < OLINE && OLINE <= offNotMin)) throw new Error(`official names don't split at chroma ${OLINE}: whites up to ${offWhiteMax}, not-whites from ${offNotMin}`);

// Where the bedsheet test flips on the chroma axis. It weighs lightness and
// tint too, so it's a band, not a line.
const band = {
  lo: Math.min(...cheeses.filter(c => !c.cie.white).map(c => c.y)),
  hi: Math.max(...cheeses.filter(c => c.cie.white).map(c => c.y)),
};

// ---- country flags (popup) ---------------------------------------------------
// ISO codes per origin; regions with no single flag (Levant, Balkans, Latin
// America) get none rather than a guess. England and Wales use the
// subdivision flags.
const FLAG_CODES = {
  France: ["FR"], Italy: ["IT"], USA: ["US"], England: ["gbeng"], Spain: ["ES"], Switzerland: ["CH"],
  Netherlands: ["NL"], Greece: ["GR"], Mexico: ["MX"], Germany: ["DE"], Denmark: ["DK"], Norway: ["NO"],
  India: ["IN"], Cyprus: ["CY"], "USA / Canada": ["US", "CA"], "Belgium / Germany": ["BE", "DE"],
  "France / Switzerland": ["FR", "CH"], Wales: ["gbwls"], Bulgaria: ["BG"], Brazil: ["BR"], Portugal: ["PT"],
  Slovakia: ["SK"], Poland: ["PL"], Sweden: ["SE"], Levant: [], "Latin America": [], Balkans: [],
};
const flagEmoji = code => code.length === 2
  ? String.fromCodePoint(...[...code].map(ch => 0x1f1e6 + ch.charCodeAt(0) - 65))
  : String.fromCodePoint(0x1f3f4, ...[...code].map(ch => 0xe0000 + ch.charCodeAt(0)), 0xe007f);
for (const c of cheeses) {
  if (!(c.o in FLAG_CODES)) throw new Error(`no flag entry for origin "${c.o}" (${c.n})`);
  c.flag = FLAG_CODES[c.o].map(flagEmoji).join("");
}

const tally = f => ({ white: cheeses.filter(f).length, notWhite: cheeses.filter(c => !f(c)).length });
const DATA = { TEAMS, OLINE, band, cheeses, AVG, official: tally(c => c.iscc.white), bedsheet: tally(c => c.cie.white),
  whiteCheddar: { hex: WHITE_CHEDDAR, iscc: official(WHITE_CHEDDAR), pt: nearestPantone(lab(WHITE_CHEDDAR)) } };

const tpl = fs.readFileSync(path.join(DIR, "template.html"), "utf8");
if (!tpl.includes("/*DATA*/null")) throw new Error("template placeholder missing");
fs.writeFileSync(OUT, tpl.replace("/*DATA*/null", JSON.stringify(DATA)));

// Report for the human.
console.log(`Official line (chroma ${OLINE}):`, DATA.official, `| bedsheet (CIE):`, DATA.bedsheet, "| bedsheet band", band);
for (const [k, v] of Object.entries(AVG)) console.log(k.padEnd(18), v.hex, `chroma ${v.y}`, v.iscc.name, "|", `${v.pt.name} ${v.pt.code}`, `| CIE W ${v.cie.W} white=${v.cie.white}`);
console.log("white cheddar", JSON.stringify(DATA.whiteCheddar));
console.log("chroma range:", Math.min(...cheeses.map(c => c.y)), "to", Math.max(...cheeses.map(c => c.y)));
console.log("official names:", JSON.stringify(cheeses.reduce((m, c) => (m[c.iscc.name] = (m[c.iscc.name] || 0) + 1, m), {})));
console.log("pounds groups:", JSON.stringify(groupSize));
