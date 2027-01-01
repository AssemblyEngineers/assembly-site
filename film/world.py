"""A made-up valley: a lake with a cherry grove on its near shore and a rocky hillside behind it.

Writes a snapshot of 12 by 12 chunks and a vanilla-only block list, in the shapes the engine reads.
"""
import hashlib, json, sys
from pathlib import Path
import numpy as np

SEED, N, MIN_Y, H = 11, 192, -64, 384
WATER = 63
rng = np.random.default_rng(SEED)

def noise(scale, seed):
    r = np.random.default_rng(seed)
    n = int(N / scale) + 3
    g = r.uniform(-1, 1, (n, n))
    t = np.arange(N) / scale
    i = t.astype(int); f = t - i; f = f * f * (3 - 2 * f)
    a = g[np.ix_(i, i)]; b = g[np.ix_(i, i + 1)]; c = g[np.ix_(i + 1, i)]; d = g[np.ix_(i + 1, i + 1)]
    fz, fx = f[:, None], f[None, :]
    return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz

def smooth(e0, e1, v):
    t = np.clip((v - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)

Z, X = np.mgrid[0:N, 0:N].astype(float)
# The lake: two joined ovals, so its shore has a cove.
warp = 5 * noise(26, 1) + 2.2 * noise(11, 2)
def oval(cx, cz, rx, rz): return np.hypot((X - cx + warp) / rx, (Z - cz + warp * .7) / rz)
lake = np.minimum(oval(104, 78, 40, 24), oval(70, 92, 22, 17))
ground = 65.6 + 1.1 * noise(30, 3) + .5 * noise(13, 4)
# Hills rise to the north (low z) and the west, higher and rougher at the edge.
north = smooth(58, 6, Z + 5 * noise(34, 5))
west = smooth(44, 4, X + 6 * noise(28, 6)) * .7
rise = np.maximum(north, west)
ground += rise * (20 + 8 * noise(38, 7) + 3 * noise(14, 8) + 1.2 * noise(7, 9))
ground += smooth(150, 188, Z + 5 * noise(30, 10)) * (7 + 3 * noise(24, 12))
ground += smooth(150, 186, X + 5 * noise(30, 13)) * (9 + 3 * noise(22, 14))
shore = smooth(.96, 1.7, lake)
bed = 57 + 1.2 * noise(12, 15) + 5.4 * smooth(.3, 1, lake)
top = np.where(lake < 1.0, np.minimum(bed, 62.4), 0) + np.where(lake >= 1.0, 64 + (ground - 64) * shore, 0)
# A level terrace on the south shore for the teahouse.
flat = smooth(1.35, .9, np.maximum(abs(X - 98) / 20, abs(Z - 116) / 13)) * (lake >= 1.0)
top = top * (1 - flat) + 65 * flat
lawn = smooth(1.25, 1.0, np.maximum(abs(X - 68) / 25, abs(Z - 140) / 27)) * (lake > 1.9)
top = top * (1 - lawn) + 66 * lawn
T = np.round(top).astype(int)

names = ["minecraft:air"]; props = [{}]; index = {("minecraft:air", ()): 0}
def b(name, **p):
    key = ("minecraft:" + name, tuple(sorted(p.items())))
    if key not in index:
        index[key] = len(names); names.append(key[0]); props.append(p)
    return index[key]
W = np.zeros((H, N, N), np.uint16)
def y(v): return v - MIN_Y
ys = np.arange(H)[:, None, None] + MIN_Y
W[ys <= T[None]] = b("stone")
gz, gx = np.gradient(top)
steep = np.hypot(gx, gz)
sand = (lake < 1.1) & (T <= 64)
rock = ((steep > 1.45) & (lake > 1.5)) | ((T > 88) & (noise(9, 20) > .1))
for d in range(1, 4):
    m = (ys == T[None] - d) & ~rock[None]
    W[m] = b("dirt")
patch = noise(9, 31)
for z in range(N):
    for x in range(N):
        t = T[z, x]
        if lake[z, x] < 1.0:
            W[y(t), z, x] = b("gravel") if patch[z, x] > .45 else b("clay") if patch[z, x] < -.62 else b("sand")
            W[y(t - 1), z, x] = b("sand")
            W[y(t + 1):y(WATER) + 1, z, x] = b("water", level="0")
        elif sand[z, x]:
            W[y(t), z, x] = b("sand"); W[y(t - 1), z, x] = b("sandstone")
        elif rock[z, x]:
            r = rng.random()
            W[y(t), z, x] = b("stone") if r < .6 else b("andesite") if r < .85 else b("mossy_cobblestone") if t < 82 else b("cobblestone")
        else:
            W[y(t), z, x] = b("grass_block", snowy="false")
W[0] = b("bedrock")

free = np.ones((N, N), bool)            # where plants may stand
free[lake < 1.02] = False
free[sand | rock] = False
keep = (abs(X - 98) < 19) & (abs(Z - 115) < 14)   # the building's ground stays clear
meadow = ((X > 34) & (X < 88) & (Z > 112) & (Z < 176)) | ((X > 130) & (X < 184) & (Z > 76) & (Z < 111))  # open ground for drawing in
trunks = []
def leaves(kind): return b(kind, distance="1", persistent="true", waterlogged="false")
def put(x, h, z, v, soft=True):
    if 0 <= x < N and 0 <= z < N and (not soft or W[y(h), z, x] == 0): W[y(h), z, x] = v
def blob(cx, cy, cz, rx, ry, v, r):
    for dx in range(-int(rx) - 1, int(rx) + 2):
        for dz in range(-int(rx) - 1, int(rx) + 2):
            for dy in range(-int(ry) - 1, int(ry) + 2):
                q = (dx / rx) ** 2 + (dz / rx) ** 2 + (dy / ry) ** 2
                if q < 1 - .28 * r.random(): put(cx + dx, cy + dy, cz + dz, v)
def cherry(x, z, r):
    t = T[z, x]; log = b("cherry_log", axis="y"); tall = int(r.integers(4, 7))
    for h in range(1, tall + 1): put(x, t + h, z, log, False)
    v = leaves("cherry_leaves")
    dx, dz = [(1, 0), (-1, 0), (0, 1), (0, -1)][r.integers(4)]
    ax = "x" if dx else "z"
    for i in (1, 2): put(x + dx * i, t + tall - 1, z + dz * i, b("cherry_log", axis=ax), False)
    put(x + dx * 3, t + tall, z + dz * 3, log, False)
    blob(x, t + tall + 1, z, 3.9, 2.1, v, r); blob(x + dx * 3, t + tall + 1, z + dz * 3, 3.1, 1.8, v, r)
    for _ in range(26):                     # petals on the ground
        px, pz = x + int(r.normal(0, 3)), z + int(r.normal(0, 3))
        if 0 <= px < N and 0 <= pz < N and free[pz, px] and W[y(T[pz, px]) + 1, pz, px] == 0:
            W[y(T[pz, px]) + 1, pz, px] = b("pink_petals", facing=["north", "south", "east", "west"][r.integers(4)], flower_amount=str(r.integers(1, 5)))
def oak(x, z, r, kind="oak"):
    t = T[z, x]; tall = int(r.integers(4, 7)) + (kind == "birch")
    for h in range(1, tall + 1): put(x, t + h, z, b(kind + "_log", axis="y"), False)
    blob(x, t + tall, z, 2.9 if kind == "oak" else 2.4, 2.4, leaves(kind + "_leaves"), r)
def spruce(x, z, r):
    t = T[z, x]; tall = int(r.integers(8, 14))
    for h in range(1, tall + 1): put(x, t + h, z, b("spruce_log", axis="y"), False)
    v = leaves("spruce_leaves"); put(x, t + tall + 1, z, v); put(x, t + tall + 2, z, v)
    rad = 1
    for h in range(tall, 2, -1):
        k = [1, 2, 1, 3, 2, 3, 2, 4, 3, 2, 3, 2][(tall - h) % 12] if tall - h < 12 else 2
        k = min(k, 1 + (tall - h) // 2 + 1, 3)
        for dx in range(-k, k + 1):
            for dz in range(-k, k + 1):
                if abs(dx) + abs(dz) <= k + (k > 1) * .5: put(x + dx, t + h, z + dz, v)
def scatter(count, gap, allowed, make):
    placed = 0
    for _ in range(count * 40):
        if placed >= count: break
        x, z = rng.integers(3, N - 3, 2)
        if not allowed[z, x] or not free[z, x] or keep[z, x] or steep[z, x] > 1.1: continue
        if any((x - a) ** 2 + (z - c) ** 2 < gap * gap for a, c in trunks): continue
        make(x, z, rng); trunks.append((x, z)); free[z, x] = False; placed += 1
near = (lake > 1.12) & (lake < 2.5) & (Z > 84) & ~meadow & (rise < .25)
high = rise > .35
scatter(34, 6.5, near, cherry)
scatter(130, 4.6, high & (T > 70) & ~meadow & ~((X < 60) & (Z > 126)), spruce)
scatter(34, 6, ~near & ~meadow & (rise < .45) & (Z < 84), lambda x, z, r: oak(x, z, r, "birch" if r.random() < .5 else "oak"))
scatter(40, 6, ((Z > 160) | (X > 150)) & ~meadow, lambda x, z, r: oak(x, z, r, "birch" if r.random() < .35 else "oak"))
for z in range(N):
    for x in range(N):
        h = y(T[z, x]) + 1
        if not free[z, x] or W[h, z, x] or keep[z, x] and rng.random() < .75: continue
        if W[h - 1, z, x] != b("grass_block", snowy="false"): continue
        r = rng.random()
        if r < .13: W[h, z, x] = b("grass")
        elif r < .15: W[h, z, x] = b("fern") if rise[z, x] > .3 else b("oxeye_daisy")
        elif r < .158: W[h, z, x] = b("azure_bluet")
        elif r < .163: W[h, z, x] = b("cornflower")
# Reeds and lily pads soften the shore.
for z in range(2, N - 2):
    for x in range(2, N - 2):
        if .8 < lake[z, x] < .98 and W[y(WATER), z, x] == b("water", level="0") and rng.random() < .045:
            W[y(WATER + 1), z, x] = b("lily_pad")
        if sand[z, x] and T[z, x] == 64 and rng.random() < .12 and (lake[z-1:z+2, x-1:x+2] < 1).any():
            for k in range(1, int(rng.integers(2, 5))): W[y(64 + k), z, x] = b("sugar_cane", age="0")

def canonical(v): return json.dumps(v, separators=(",", ":"), sort_keys=True).encode()
def save(folder, v):
    data = canonical(v); d = hashlib.sha256(data).hexdigest(); folder.mkdir(parents=True, exist_ok=True)
    (folder / f"{d}.json").write_bytes(data); return d

def snapshot():
    chunks = []
    for cz in range(N // 16):
        for cx in range(N // 16):
            cells = W[:, cz * 16:cz * 16 + 16, cx * 16:cx * 16 + 16].reshape(-1)
            cut = np.flatnonzero(np.diff(cells)) + 1
            starts = np.concatenate(([0], cut)); counts = np.diff(np.concatenate((starts, [cells.size])))
            pal, runs = [], []
            seen = {}
            for v, c in zip(cells[starts].tolist(), counts.tolist()):
                if v not in seen: seen[v] = len(pal); pal.append({"block": names[v], "properties": props[v]})
                runs += [seen[v], c]
            chunks.append({"chunk": [cx, cz], "status": "ok", "palette": pal, "runs": runs,
                           "biomes": {"palette": ["minecraft:cherry_grove"], "runs": [0, H * 4]}})
    return {"dimension": "minecraft:overworld", "tick": 1000, "min_y": MIN_Y, "height": H,
            "box": {"cx": 0, "cz": 0, "count_x": N // 16, "count_z": N // 16}, "chunks": chunks}

if __name__ == "__main__":
    site, source = Path(sys.argv[1]), json.loads(Path(sys.argv[2]).read_bytes())
    registry = {"game": "1.20.1", "mods": {"minecraft": "1.20.1"},
                "blocks": {k: v for k, v in source["blocks"].items() if v["mod"] == "minecraft"}, "biomes": source["biomes"]}
    store = site / (".ae-world" if (site / "world.ae").exists() else ".ae")
    print("registry", save(store / "registry", registry)); print("snapshot", save(store / "snapshots", snapshot()))
    print("top", T.min(), T.max(), "teahouse ground", np.unique(T[106:126, 82:114]), "trees", len(trunks))
    np.save(site.parent / "top.npy", T)
