#!/usr/bin/env python3
"""Build the Ascent & Ashes Studio HQ static site.

Copies public/ -> dist/, stamps the service-worker cache version and
validates the manifest. Zero dependencies (Python 3 stdlib only).

Usage:
  python3 scripts/build.py
"""
import json
import os
import re
import shutil
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.dirname(HERE)
PUBLIC = os.path.join(WEB, "public")
DIST = os.path.join(WEB, "dist")


def main():
    if not os.path.isdir(PUBLIC):
        sys.exit("public/ not found next to scripts/")

    if os.path.isdir(DIST):
        shutil.rmtree(DIST)
    shutil.copytree(PUBLIC, DIST)

    build_id = time.strftime("%Y%m%d%H%M%S")
    sw_path = os.path.join(DIST, "sw.js")
    with open(sw_path, "r", encoding="utf-8") as fh:
        sw = fh.read()
    sw = sw.replace("__BUILD_ID__", build_id)
    with open(sw_path, "w", encoding="utf-8") as fh:
        fh.write(sw)

    # GitHub Pages: don't run Jekyll
    with open(os.path.join(DIST, ".nojekyll"), "w", encoding="utf-8") as fh:
        fh.write("")

    # Validate manifest + data files
    with open(os.path.join(DIST, "manifest.json"), "r", encoding="utf-8") as fh:
        manifest = json.load(fh)
    for icon in manifest.get("icons", []):
        icon_path = os.path.normpath(os.path.join(DIST, icon["src"].replace("./", "", 1)))
        if not os.path.isfile(icon_path):
            sys.exit("manifest icon missing: " + icon["src"])

    # Live state feed (auto-updatable by Asra on GitHub) must be valid JSON
    live_path = os.path.join(DIST, "data", "live-state.json")
    if not os.path.isfile(live_path):
        sys.exit("data/live-state.json missing from public/")
    with open(live_path, "r", encoding="utf-8") as fh:
        live = json.load(fh)
    if live.get("schema") != "ascent-ashes.live-state/v1" or not isinstance(live.get("episodes"), list):
        sys.exit("data/live-state.json has an unexpected schema")
    print("  live state: %s · %d episodes · %d logs · generated %s" % (
        live.get("schema"), len(live.get("episodes", [])), len(live.get("logs", [])), live.get("generated_at")))

    files = []
    total = 0
    for root, _, names in os.walk(DIST):
        for n in names:
            p = os.path.join(root, n)
            files.append(os.path.relpath(p, DIST))
            total += os.path.getsize(p)

    print("BUILD OK → %s" % DIST)
    print("  build id : %s" % build_id)
    print("  files    : %d (%.1f KB)" % (len(files), total / 1024.0))
    print("  manifest : %s · %d icons · start_url %s · dir %s" % (manifest["name"], len(manifest["icons"]), manifest["start_url"], manifest.get("dir")))


if __name__ == "__main__":
    main()
