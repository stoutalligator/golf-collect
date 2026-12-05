"""Cut one state's OpenStreetMap golf features into one small file per course, in a single pass over the extract.

    python scripts/courses/chunk-osm.py <file.osm.pbf> <boxes.json> <outdir>

<boxes.json> maps course id → [south, west, north, east]. For each course, <outdir>/local-<id>.json gets the same rows
extract-osm.py writes for that box (golf features and the course outline whose anchor point is inside the box), so the
build reads a few KB per course instead of re-reading the whole state every time. Reading the state once is what makes
this fast: Florida's 630 MB extract is read once instead of once per course.

© OpenStreetMap contributors (ODbL 1.0). Extract: Geofabrik (download.geofabrik.de).
"""
import importlib.util
import json
import math
import os
import sys
from collections import defaultdict

import osmium

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("extract_osm", os.path.join(here, "extract-osm.py"))
xo = importlib.util.module_from_spec(spec)
spec.loader.exec_module(xo)

CELL = 0.05  # degrees; boxes are about 0.04 across, so each touches at most four cells


def cell(lon, lat):
    return (math.floor(lon / CELL), math.floor(lat / CELL))


def main():
    pbf, boxes_file, outdir = sys.argv[1], sys.argv[2], sys.argv[3]
    boxes = json.load(open(boxes_file, encoding="utf-8"))
    os.makedirs(outdir, exist_ok=True)
    # Index every course box by the grid cells it touches.
    index = defaultdict(list)
    for cid, (s, w, n, e) in boxes.items():
        for cx in range(math.floor(w / CELL), math.floor(e / CELL) + 1):
            for cy in range(math.floor(s / CELL), math.floor(n / CELL) + 1):
                index[(cx, cy)].append(cid)
    rows = defaultdict(list)

    def owners(lon, lat):
        return [cid for cid in index.get(cell(lon, lat), []) if xo.inside(tuple(boxes[cid]), lon, lat)]

    wkt = osmium.geom.WKTFactory()
    fp = (
        osmium.FileProcessor(pbf)
        .with_locations()
        .with_areas()
        .with_filter(osmium.filter.KeyFilter("golf", "leisure"))
    )
    for obj in fp:
        tags = obj.tags
        golf = tags.get("golf")
        leisure = tags.get("leisure")
        if leisure == "golf_course":
            kind, name_tag = "outline", tags.get("name", "")
        elif golf in xo.GOLF:
            kind, name_tag = golf, ""
        else:
            continue
        if obj.is_area():
            try:
                text = wkt.create_multipolygon(obj)
            except RuntimeError as err:
                print(f"skipped invalid area {obj.id}: {err}", file=sys.stderr)
                continue
            coords = xo.rings_from_wkt(text)
            if not coords or not coords[0]:
                continue
            anchor = coords[0][0]
            geom = {"kind": "area", "rings": coords}
        else:
            if not hasattr(obj, "nodes"):
                continue
            text = wkt.create_linestring(obj)
            coords = xo.line_coords(text)
            if not coords:
                continue
            anchor = coords[len(coords) // 2]
            geom = {"kind": "line", "coords": coords}
        lon, lat = anchor
        owned = owners(lon, lat)
        if not owned:
            continue
        row = {"type": kind, "golf": golf, "ref": tags.get("ref"), "name": tags.get("name") or name_tag, "osm": xo.osm_ref(obj), **geom}
        for cid in owned:
            rows[cid].append(row)

    for cid in boxes:
        with open(os.path.join(outdir, f"local-{cid}.json"), "w", encoding="utf-8") as f:
            json.dump(rows.get(cid, []), f)
    print(json.dumps({"courses": len(boxes), "with_features": sum(1 for cid in boxes if rows.get(cid))}))


if __name__ == "__main__":
    main()
