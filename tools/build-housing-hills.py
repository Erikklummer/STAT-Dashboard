"""
build-housing-hills.py — makes js/data/housing-hills.bin, the height of the
ground all over Denmark for the close-up on Housing > Map
(js/housing-blocks.js).

  pip install numpy scipy tifffile imagecodecs
  python3 tools/build-housing-hills.py <folder for the downloads, ~470 MB>

The heights come from the EU's Copernicus satellites (Copernicus DEM GLO-30,
one point every 30 m, free to use with credit). Satellites see the tops of
trees and houses, so the ground is guessed: in each square of 156 m the
lower end (20%) of what is there counts, and a wood is lowered by as much as
its edge stands above the land next to it. Only run it again if the squares
of the map change (tools/housing-grid.js); raise HILLS_V in
js/housing-blocks.js then.

The file: one byte per square of 156 m (16 along a big block of 2.5 km), row
by row from the top left corner of the map, in steps of 0.7 m; each byte
written as the difference from a guess out of its three neighbours before it
(as in lossless JPEG), then gzipped. js/housing-streets-worker.js reads it.
"""
import gzip, json, re, subprocess, sys, urllib.request
from pathlib import Path
import numpy as np
import tifffile
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parent.parent
FOLDER = Path(sys.argv[1])
FOLDER.mkdir(parents=True, exist_ok=True)
K, STEP, R = 16, 0.7, 6371000.0
SITE = "https://copernicus-dem-30m.s3.amazonaws.com"

# The map's squares and the land on them (0 none, 4 wood, 5 lake), from the page's own files.
READ = r"""
const vm = require("vm"), fs = require("fs"), box = { Dash: {} };
box.window = box; vm.createContext(box);
const run = (f) => vm.runInContext(fs.readFileSync("js/data/" + f, "utf8"), box);
run("housing-blocks.js");
const B = box.Dash.HOUSING_BLOCKS, K = 16, W = B.cols * K, H = B.rows * K, out = Buffer.alloc(W * H);
const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const unpack = (s, n) => { const o = new Uint8Array(n); let i = 0; for (const m of s.matchAll(/([A-Za-z])(\d*)/g)) { const k = m[2] ? +m[2] : 1; o.fill(A.indexOf(m[1]), i, i + k); i += k; } return o; };
for (const f of fs.readdirSync("js/data/housing-land")) {
  if (f.includes("-")) continue; // a postcode: part of its city
  run("housing-land/" + f);
  const d = box.Dash.HOUSING_LAND[f.slice(0, -3)], k = d.k, [c0, r0, w, h] = d.at, own = unpack(d.own, w * k * h * k), land = unpack(d.land, w * k * h * k);
  for (let r = r0 * K; r < Math.min(H, (r0 + h) * K); r++) for (let c = c0 * K; c < Math.min(W, (c0 + w) * K); c++) {
    if (r < 0 || c < 0) continue;
    const i = Math.floor(((r + 0.5) / K - r0) * k) * w * k + Math.floor(((c + 0.5) / K - c0) * k);
    if (own[i] === 1) out[r * W + c] = land[i] || 1;
  }
}
process.stdout.write(JSON.stringify({ W, H, origin: B.origin, cell: B.cell * 1000 }) + "\n");
process.stdout.write(out);
"""
raw = subprocess.run(["node", "-e", READ], cwd=ROOT, stdout=subprocess.PIPE, check=True).stdout
cut = raw.index(b"\n")
grid = json.loads(raw[:cut])
W, H, (x0, y1), S = grid["W"], grid["H"], grid["origin"], grid["cell"] / K
land = np.frombuffer(raw[cut + 1 :], np.uint8).reshape(H, W)
ours = nd.binary_closing(np.pad(land > 0, 4), iterations=3)[4:-4, 4:-4] | (land > 0)  # with the slivers between municipalities

tiles = {}
for lat in range(54, 58):
    for lon in (8, 9, 10, 11, 12, 14, 15):
        name = f"Copernicus_DSM_COG_10_N{lat}_00_E{lon:03d}_00_DEM"
        file = FOLDER / f"{name}.tif"
        if not file.exists():
            urllib.request.urlretrieve(f"{SITE}/{name}/{name}.tif", file)
        tiles[lat, lon] = tifffile.imread(file, key=0).astype(np.float32)


def seen(x, y):  # what the satellites saw on places of the map, in metres
    d, a = y / R, x / R
    lon = 10.5 + np.degrees(np.arctan2(np.sinh(a), np.cos(d)))
    lat = np.degrees(np.arcsin(np.sin(d) / np.cosh(a)))
    out = np.zeros(x.shape, np.float32)
    for (la, lo), t in tiles.items():
        s = (np.floor(lat) == la) & (np.floor(lon) == lo)
        h, w = t.shape
        out[s] = t[np.clip(((la + 1 - lat[s]) * h).round().astype(int), 0, h - 1), np.clip(((lon[s] - lo) * w).round().astype(int), 0, w - 1)]
    return out


rows, cols = np.nonzero(nd.binary_dilation(ours, iterations=4))
spread = np.linspace(-0.8, 0.8, 6)
points = np.stack([seen(x0 + (cols + 0.5 + i) * S, y1 - (rows + 0.5 + j) * S) for i in spread for j in spread])
high = np.zeros((H, W), np.float32)
high[rows, cols] = np.clip(np.percentile(points, 20, axis=0), 0, None)

# Woods: down by how much they stand above the land around them, 16 m at most.
wood = land == 4
beside = (land > 0) & ~wood & (land != 5)
which, n = nd.label(wood)
ids, steps = [], []
for axis in (0, 1):
    for s in (-2, -1, 1, 2):
        edge = wood & np.roll(beside, s, axis)
        ids.append(which[edge])
        steps.append((high - np.roll(high, s, axis))[edge])
ids, steps = np.concatenate(ids), np.concatenate(steps)
count = np.bincount(ids, minlength=n + 1)
drop = np.clip(np.bincount(ids, steps, minlength=n + 1) / np.maximum(count, 1), 0, 16)
high = np.clip(high - drop[which] * wood, 0, None)

# A little smoother, without the sea pulling the coast down.
weight = nd.gaussian_filter(ours.astype(np.float32), 0.8)
smooth = nd.gaussian_filter(np.where(ours, high, 0), 0.8) / np.maximum(weight, 1e-3)
high = np.where(weight > 0.02, smooth, 0)

q = np.clip(np.round(high / STEP), 0, 255).astype(np.int16)
p = np.pad(q, ((1, 0), (1, 0)))
left, above, corner = p[1:, :-1], p[:-1, 1:], p[:-1, :-1]
guess = np.where(corner >= np.maximum(left, above), np.minimum(left, above), np.where(corner <= np.minimum(left, above), np.maximum(left, above), left + above - corner))
data = gzip.compress(((q - guess) & 255).astype(np.uint8).tobytes(), 9, mtime=0)
(ROOT / "js/data/housing-hills.bin").write_bytes(data)
at = np.unravel_index(np.argmax(high), high.shape)
print(f"{W} x {H}, {len(data) // 1024} KB, highest {high.max():.0f} m, {(ours).sum()} squares of land")
np.save(FOLDER / "hills.npy", high)
