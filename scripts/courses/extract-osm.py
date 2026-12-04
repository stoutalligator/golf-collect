"""Golf features from a local OpenStreetMap extract (no Overpass, no server load).

    python scripts/courses/extract-osm.py <file.osm.pbf> <south> <west> <north> <east> <out.json>

Reads the state extract once and writes every golf feature (hole lines, greens, tees, fairways, bunkers, water)
whose centre is inside the box, as GeoJSON-like rows: {type, ref, name, golf, coords}. Multipolygon relations
(a fairway with an island, say) are included as areas, so nothing is lost because it's a relation.
The course outline (leisure=golf_course) is included too, so the caller can pick the course's own area by name.

© OpenStreetMap contributors (ODbL 1.0). Extract: Geofabrik (download.geofabrik.de).
"""
import json
import re
import sys

import osmium

GOLF = {"hole", "green", "tee", "fairway", "bunker", "water_hazard", "lateral_water_hazard"}
WKT_RING = re.compile(r"\(([-0-9. ,]+)\)")


def rings_from_wkt(wkt):
    """Polygon rings as [[lon, lat], …] lists from a (MULTI)POLYGON WKT string."""
    out = []
    for m in WKT_RING.finditer(wkt):
        pts = [[float(x) for x in p.strip().split(" ")[:2]] for p in m.group(1).split(",") if p.strip()]
        if len(pts) >= 3:
            out.append(pts)
    return out


def line_coords(wkt):
    m = re.search(r"\(([-0-9. ,]+)\)", wkt)
    return [[float(x) for x in p.strip().split(" ")[:2]] for p in m.group(1).split(",")] if m else []


def osm_ref(obj):
    """'r<id>' for a multipolygon relation, 'w<id>' for a way, as OpenStreetMap writes them."""
    if obj.is_area():
        oid = obj.orig_id()
        return f"r{oid}" if oid < 0 or obj.is_multipolygon() else f"w{oid}"
    return f"w{obj.id}"


def inside(box, lon, lat):
    s, w, n, e = box
    return s <= lat <= n and w <= lon <= e


def main():
    path, s, w, n, e, out = sys.argv[1], *map(float, sys.argv[2:6]), sys.argv[6]
    box = (s, w, n, e)
    wkt = osmium.geom.WKTFactory()
    rows = []
    fp = (
        osmium.FileProcessor(path)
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
        elif golf in GOLF:
            kind, name_tag = golf, ""
        else:
            continue
        if obj.is_area():
            try:
                text = wkt.create_multipolygon(obj)
            except RuntimeError as err:
                # OpenStreetMap has some invalid areas (e.g. NJ area 3144622264): skip that one, keep the rest.
                print(f"skipped invalid area {obj.id}: {err}", file=sys.stderr)
                continue
            coords = rings_from_wkt(text)
            if not coords or not coords[0]:
                continue
            lon, lat = coords[0][0]
            if not inside(box, lon, lat):
                continue
            geom = {"kind": "area", "rings": coords}
        else:
            if not hasattr(obj, "nodes"):
                continue
            text = wkt.create_linestring(obj)
            coords = line_coords(text)
            if not coords:
                continue
            lon, lat = coords[len(coords) // 2]
            if not inside(box, lon, lat):
                continue
            geom = {"kind": "line", "coords": coords}
        rows.append(
            {
                "type": kind,
                "golf": golf,
                "ref": tags.get("ref"),
                "name": tags.get("name") or name_tag,
                "osm": osm_ref(obj),
                **geom,
            }
        )
    with open(out, "w", encoding="utf-8") as f:
        json.dump(rows, f)
    counts = {}
    for r in rows:
        counts[r["type"]] = counts.get(r["type"], 0) + 1
    print(json.dumps(counts))


if __name__ == "__main__":
    main()
