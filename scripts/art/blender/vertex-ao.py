"""Bake short-range occlusion for local, tightly packed character meshes."""

import json
import math
import struct
import sys
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def shade(model):
    buf = bytearray(model.read_bytes())
    jslen = struct.unpack_from("<I", buf, 12)[0]
    js = json.loads(buf[20 : 20 + jslen])
    cast = js["asset"]["generator"] == "Infinity | Painted cast"
    if not cast and js["asset"]["generator"] != "Infinity | 手绘旅人 · local sculpt study":
        raise ValueError("Expected a local character export")
    start = 28 + jslen
    # The raw base colour table remains a source asset; repeated baking is a no-op.
    if js["asset"].get("extras", {}).get("bakedAO"):
        print(model.name, "already shaded")
        return

    def data(idx, typ):
        acc = js["accessors"][idx]
        view = js["bufferViews"][acc["bufferView"]]
        off = start + view["byteOffset"] + acc.get("byteOffset", 0)
        if view["byteLength"] != acc["count"] * struct.calcsize(typ):
            raise ValueError("Unexpected layout")
        return list(struct.iter_unpack(typ, buf[off : off + view["byteLength"]])), off

    ns = 28
    probes = []
    for i in range(ns):
        z = math.sqrt((i + 0.5) / ns)
        r = math.sqrt(1 - z * z)
        probes.append((math.cos(i * 2.39996) * r, math.sin(i * 2.39996) * r, z))
    for m in js["meshes"]:
        if m["name"] == "CinnabarStream":
            continue
        pr = m["primitives"][0]
        att = pr["attributes"]
        xyz, _ = data(att["POSITION"], "<fff")
        normals, _ = data(att["NORMAL"], "<fff")
        rgba, dst = data(att["COLOR_0"], "<HHHH")
        effects = data(att["_INK"], "<BBBB")[0] if cast else None
        bufidx = pr["indices"]
        idx, _ = data(bufidx, "<H" if js["accessors"][bufidx]["componentType"] == 5123 else "<I")
        ids = [p[0] for p in idx]
        bvh = BVHTree.FromPolygons(xyz, list(zip(ids[::3], ids[1::3], ids[2::3])), all_triangles=True)
        memo = {}
        for j, (pos, normal, color) in enumerate(zip(xyz, normals, rgba)):
            n = Vector(normal).normalized()
            p = Vector(pos) + n * 0.0031
            # Normals on a crease diverge deliberately. Nearby nearly coplanar faces can share probes.
            key = tuple(round(x * 10000) for x in pos) + tuple(round(x * 7) for x in normal)
            if key not in memo:
                reach = 0.046 if pos[1] < 1.53 else 0.032
                u = n.cross(Vector((1, 0, 0) if abs(n.x) < 0.87 else (0, 1, 0))).normalized()
                v = n.cross(u)
                total = 0.0
                for x, y, z in probes:
                    dist = bvh.ray_cast(p, u * x + v * y + n * z, reach)[3]
                    if dist is not None:
                        total += 0.28 + 0.72 * (1 - dist / reach)
                memo[key] = min(0.49, (total / ns) * 0.76)
            occ = memo[key]
            if effects:
                occ *= 1.0 - effects[j][0] / 255
            new = [round(c * (1 - occ * k)) for c, k in zip(color[:3], (1.03, 0.98, 0.89))]
            struct.pack_into("<HHHH", buf, dst + 8 * j, *new, color[3])
        print(model.name, m["name"], len(memo), "hemi samples")
    js["asset"]["extras"]["bakedAO"] = True
    package = json.dumps(js, ensure_ascii=False, separators=(",", ":")).encode("utf8")
    package += b" " * ((-len(package)) % 4)
    out = (
        struct.pack("<III", 0x46546C67, 2, 28 + len(package) + len(buf) - start)
        + struct.pack("<II", len(package), 0x4E4F534A)
        + package
        + buf[start - 8 :]
    )
    model.write_bytes(out)


if not bpy.app.background or "--" not in sys.argv:
    raise RuntimeError("Run through npm run model:build in a separate background process")
for study in sys.argv[sys.argv.index("--") + 1 :]:
    shade(Path(study).resolve())
