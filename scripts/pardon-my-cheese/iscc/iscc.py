"""ISCC-NBS color name for sRGB hex colors.

sRGB (D65) -> XYZ -> Bradford adaptation to Illuminant C -> xyY ->
Munsell (colour-science, ASTM D1535 renotation) -> ISCC-NBS block lookup.
Block table: System_ISCC-NBS.txt from the munsellinterpol R package
(GPL >= 3), transcribed from NBS Special Publication 440 (1976).
"""
import sys, json, re, os, warnings
import numpy as np, colour

HERE = os.path.dirname(os.path.abspath(__file__))
FAMILY = {"R": 0, "YR": 10, "Y": 20, "GY": 30, "G": 40, "BG": 50, "B": 60, "PB": 70, "P": 80, "RP": 90}

def read_tsv(name):
    rows = [l.rstrip("\n").split("\t") for l in open(os.path.join(HERE, name)) if l.strip() and not l.startswith("#")]
    head, body = rows[0], rows[1:]
    return [dict(zip(head, r)) for r in body]

BLOCKS = [{k: (float(v) if k in ("Hmin","Hmax","Vmin","Vmax","Cmin","Cmax") else v) for k, v in r.items()} for r in read_tsv("System_ISCC-NBS.txt")]
NAMES = {int(r["Number"]): r["Name"] for r in read_tsv("Centroids_ISCC-NBS.txt")}
CENTROIDS = {int(r["Number"]): r["MunsellSpec"] for r in read_tsv("Centroids_ISCC-NBS.txt")}

def parse_munsell(spec):
    s = spec.strip().upper().replace(" ", "")
    m = re.match(r"^N([0-9.]+)/?([0-9.]*)$", s)
    if m: return (1.0, float(m.group(1)), 0.0)  # neutral: chroma 0, any hue
    m = re.match(r"^([0-9.]+)(R|YR|Y|GY|G|BG|B|PB|P|RP)([0-9.]+)/([0-9.]+)$", s)
    if not m: raise ValueError(f"bad Munsell spec {spec!r}")
    h = FAMILY[m.group(2)] + float(m.group(1))
    return (h, float(m.group(3)), float(m.group(4)))

def block(hvc):
    h, v, c = hvc
    h = ((h - 1) % 100) + 1          # wrap to [1,101), as munsellinterpol does
    if v >= 10: v = 10 - 1e-6        # upper comparisons are strict
    hits = [b for b in BLOCKS if b["Hmin"] <= h < b["Hmax"] and b["Vmin"] <= v < b["Vmax"] and b["Cmin"] <= c < b["Cmax"]]
    if len(hits) != 1: raise RuntimeError(f"expected 1 block for {hvc}, got {len(hits)}")
    n = int(hits[0]["Number"]); return n, NAMES[n]

C = colour.CCS_ILLUMINANTS["CIE 1931 2 Degree Standard Observer"]["C"]
D65 = colour.CCS_ILLUMINANTS["CIE 1931 2 Degree Standard Observer"]["D65"]
def hex_to_munsell(hexs):
    rgb = np.array([int(hexs[i:i+2], 16) for i in (1, 3, 5)]) / 255
    XYZ = colour.sRGB_to_XYZ(rgb)
    XYZ_C = colour.chromatic_adaptation(XYZ, colour.xy_to_XYZ(D65), colour.xy_to_XYZ(C), method="Von Kries", transform="Bradford")
    xyY = colour.XYZ_to_xyY(XYZ_C)
    xyY[2] = min(xyY[2], 1.0)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        return colour.xyY_to_munsell_colour(xyY, hue_decimals=2, value_decimals=2, chroma_decimals=2)

def classify(hexs):
    spec = hex_to_munsell(hexs)
    n, name = block(parse_munsell(spec))
    return {"munsell": spec, "number": n, "name": name, "white": name.split()[-1] == "white"}

if __name__ == "__main__":
    print(json.dumps({h: classify(h) for h in json.load(sys.stdin)}))
