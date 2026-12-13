# ISCC-NBS lookup

`iscc.py` names a color the way the US National Bureau of Standards color
dictionary does (the ISCC-NBS system).

- `System_ISCC-NBS.txt` and `Centroids_ISCC-NBS.txt` come from the
  `munsellinterpol` R package (v3.6-0, inst/extdata), GPL (>= 3), by Jose
  Gama, Paul Centore and Glenn Davis. They transcribe the 267 color-name
  blocks from Kelly & Judd, *Color: Universal Language and Dictionary of
  Names*, NBS Special Publication 440 (1976).
- `iscc.py` converts sRGB to Munsell with the `colour-science` Python
  package (renotation data, Illuminant C, Bradford adaptation from D65),
  then looks up the block the same way munsellinterpol's
  `ColorBlockFromMunsell()` does.
- It needs Python 3 and `pip install colour-science`. `build.js` runs it and
  stops if it fails.
