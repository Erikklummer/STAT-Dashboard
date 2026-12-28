"""
build-housing-north-hills.py — makes js/data/housing-north-gl.bin and -fo.bin,
the height of the ground in Greenland and on the Faroe Islands for the Easter
egg on Housing > Map (js/housing-blocks.js).

  pip install numpy scipy tifffile imagecodecs
  python3 tools/build-housing-north-hills.py <folder with the downloads>

The heights are the EU's Copernicus DEM (free to use with credit), as in
tools/build-housing-hills.py: the overview of 370 m of GLO-90 for Greenland
(gl_<lat>_<lon>.tif, the first 180 kB of each file hold it) and GLO-30 for the
Faroes (fo_<lat>_<lon>.tif). One byte per square, packed as housing-hills.bin.
Run tools/build-housing-north.js first: it says where the squares are.
"""
import gzip, json, sys
from pathlib import Path
import numpy as np
import tifffile
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parent.parent
FOLDER = Path(sys.argv[1])
R = 6371000.0
SQUARES = {"gl": (16, 14.0), "fo": (8, 3.5)}  # along one big block; metres in one step
text = (ROOT / "js/data/housing-north.js").read_text()
worlds = json.loads(text[text.index("HOUSING_NORTH = ") + 16 :].rstrip().rstrip(";"))
for name, w in worlds.items():
    K, STEP = SQUARES[name]
    W, H, S, (x0, y1) = w["cols"] * K, w["rows"] * K, w["cell"] * 1000 / K, w["origin"]
    x, y = np.meshgrid(x0 + (np.arange(W * 2) + 0.5) * S / 2, y1 - (np.arange(H * 2) + 0.5) * S / 2)
    d, a = y / R, x / R
    lon = w["lon0"] + np.degrees(np.arctan2(np.sinh(a), np.cos(d)))
    lat = np.degrees(np.arcsin(np.sin(d) / np.cosh(a)))
    high = np.zeros(x.shape, np.float32)
    for f in sorted(FOLDER.glob(name + "_*.tif")):
        la, west = map(int, f.stem.split("_")[1:])
        lo = -west
        # Only the part of the map around this degree.
        l, b = np.meshgrid(np.radians(np.linspace(lo, lo + 1, 5) - w["lon0"]), np.radians(np.linspace(la, la + 1, 5)))
        k = np.cos(b) * np.sin(l)
        px, py = (R / 2 * np.log((1 + k) / (1 - k)) - x0) / S * 2, (y1 - R * np.arctan2(np.tan(b), np.cos(l))) / S * 2
        part = np.s_[max(0, int(py.min()) - 9) : max(0, int(py.max()) + 9), max(0, int(px.min()) - 9) : max(0, int(px.max()) + 9)]
        lat_, lon_ = lat[part], lon[part]
        s = (np.floor(lat_) == la) & (np.floor(lon_) == lo)
        if not s.any():
            continue
        t = tifffile.TiffFile(f).pages[-1 if name == "gl" else 0].asarray().astype(np.float32)
        t = nd.gaussian_filter(t, 1 if name == "gl" else 1.5)
        h, v = t.shape
        high[part][s] = t[np.clip(((la + 1 - lat_[s]) * h).astype(int), 0, h - 1), np.clip(((lon_[s] - lo) * v).astype(int), 0, v - 1)]
    high = np.clip(high, 0, None).reshape(H, 2, W, 2).mean((1, 3))
    q = np.clip(np.round(high / STEP), 0, 255).astype(np.int16)
    p = np.pad(q, ((1, 0), (1, 0)))
    left, above, corner = p[1:, :-1], p[:-1, 1:], p[:-1, :-1]
    guess = np.where(corner >= np.maximum(left, above), np.minimum(left, above), np.where(corner <= np.minimum(left, above), np.maximum(left, above), left + above - corner))
    data = gzip.compress(((q - guess) & 255).astype(np.uint8).tobytes(), 9, mtime=0)
    (ROOT / f"js/data/housing-north-{name}.bin").write_bytes(data)
    print(f"{name}: {W} x {H}, {len(data) // 1024} KB, highest {high.max():.0f} m")
