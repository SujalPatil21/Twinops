"""Verify TwinOps V5 exported GLB structure and manifest without Blender."""
import argparse
import json
import math
import struct
from pathlib import Path

def glb_json(path):
    data = path.read_bytes()
    magic, version, length, json_length, chunk_type = struct.unpack_from("<4sIIII", data)
    assert (magic, version, length, chunk_type) == (b"glTF", 2, len(data), 0x4E4F534A), path
    return json.loads(data[20:20 + json_length])

def verify(root):
    layout = json.loads((root / "layout.json").read_text())["assets"]
    records = {a["code"]: a for a in layout}
    assert len(layout) == len(records) == 19
    assert len({a["slot"] for a in layout}) == len(layout)
    edges = {(source, a["code"]) for a in layout for source in a["dependencyCodes"]}
    assert len(edges) == 37
    assert all(source in records and target in records for source, target in edges)
    active, done = set(), set()
    def visit(code):
        assert code not in active, f"Dependency cycle at {code}"
        if code in done:
            return
        active.add(code)
        for source in records[code]["dependencyCodes"]:
            visit(source)
        active.remove(code)
        done.add(code)
    for code in records:
        visit(code)
    base = glb_json(root / "facility.glb")
    routed = {
        (node["extras"]["sourceCode"], node["extras"]["targetCode"])
        for node in base["nodes"] if node.get("name", "").startswith("DependencyRoute__")
    }
    assert routed == edges
    assert sum(node.get("name", "").startswith("DependencyRoute__") for node in base["nodes"]) == len(edges)
    scene = glb_json(root / "facility_preview.glb")
    by_name = {n.get("name"): n for n in scene["nodes"]}
    for code, asset in records.items():
        node = by_name[code]
        expected = [asset["position"][axis] for axis in "xyz"]
        assert all(abs(a - b) < 1e-5 for a, b in zip(node.get("translation", [0, 0, 0]), expected)), code
        angle = asset["rotation"]["y"]
        quaternion = [0, math.sin(angle / 2), 0, math.cos(angle / 2)]
        dot = sum(a * b for a, b in zip(node.get("rotation", [0, 0, 0, 1]), quaternion))
        assert abs(abs(dot) - 1) < 1e-5, code
        assert sum(name.startswith(code + "__StatusIndicator") for name in by_name if name) == 8, code
    for filename in sorted({a["model"] for a in layout} | {"facility.glb", "facility_preview.glb"}):
        print(f"{filename}: {len(glb_json(root / filename)['nodes'])} nodes")
    print("PASS: 19 assets, 152 status markers, 37 dependency edges, no cycles, correct placements and unique slots.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("models", type=Path, nargs="?", default=Path("models"))
    verify(parser.parse_args().models)
