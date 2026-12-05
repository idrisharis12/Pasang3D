#!/usr/bin/env python3
"""Fetch IKEA product pages and their assembly manuals, then extract a
dimensioned part spec per product.

Products are declared with their product-page slug + article code; the
product page yields the real manual PDF URL. Known overall dimensions come
from the page's structured data when present.

Usage:
  python3 scripts/fetch_ikea_product.py            # fetch all, build catalog
  python3 scripts/fetch_ikea_product.py --only micke-desk-white
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = REPO_ROOT / "data" / "ikea_manuals"
CATALOG_PATH = OUT_DIR / "catalog.json"

# Curated popular IKEA furniture (slug → product page). Manual URLs are
# discovered from each page, so this stays valid as IKEA revs the docs.
PRODUCTS: dict[str, dict] = {
    "micke-desk-white": {"page": "micke-desk-white-80213074", "name": "MICKE", "type": "desk"},
    "alex-drawer-unit-white": {"page": "alex-drawer-unit-white-20208044", "name": "ALEX", "type": "drawer unit", "done": True},
    "billy-bookcase-white": {"page": "billy-bookcase-white-00263850", "name": "BILLY", "type": "bookcase"},
    "kallax-shelf-unit-white": {"page": "kallax-shelf-unit-white-00275935", "name": "KALLAX", "type": "shelf unit"},
    "lack-coffee-table-white": {"page": "lack-coffee-table-white-00104291", "name": "LACK", "type": "coffee table"},
    "lack-side-table-white": {"page": "lack-side-table-white-90281673", "name": "LACK", "type": "side table"},
    "malm-bed-frame-high": {"page": "malm-bed-frame-high-white-00493938", "name": "MALM", "type": "bed frame"},
    "poang-armchair": {"page": "poang-armchair-birch-veneer-s80282758", "name": "POÄNG", "type": "armchair"},
    "hemnes-bookcase-white": {"page": "hemnes-bookcase-white-10383420", "name": "HEMNES", "type": "bookcase"},
    "detolf-glass-cabinet": {"page": "detolf-glass-door-cabinet-black-brown-00164231", "name": "DETOLF", "type": "glass cabinet"},
}

UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36"}


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read()


def manual_url_for(slug: str) -> str | None:
    page = fetch(f"https://www.ikea.com/us/en/p/{slug}/").decode("utf-8", "replace")
    m = re.search(r'assembly_instructions/([^"\\]+\.pdf)', page)
    return f"https://www.ikea.com/us/en/assembly_instructions/{m.group(1)}" if m else None


def search_product(name: str, type_name: str = "") -> dict | None:
    """Resolve a product via IKEA's public search API: returns name, dimensions, url."""
    q = urllib.parse.quote(f"{name} {type_name}".strip())
    url = f"https://sik.search.blue.cdtapps.com/us/en/search-result-page?types=PRODUCT&q={q}"
    req = urllib.request.Request(url, headers={**UA, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        d = json.loads(resp.read().decode("utf-8"))

    def find_items(o, depth=0):
        if depth > 4:
            return []
        if isinstance(o, dict):
            for k, v in o.items():
                if k == "items" and isinstance(v, list) and v and isinstance(v[0], dict) and "product" in v[0]:
                    return v
                r = find_items(v, depth + 1)
                if r:
                    return r
        if isinstance(o, list):
            for v in o:
                r = find_items(v, depth + 1)
                if r:
                    return r
        return []

    for it in find_items(d):
        p = it["product"]
        if p.get("name") == name.upper():
            return {
                "url": p.get("pipUrl") or p.get("url", ""),
                "dimensions": p.get("itemMeasureReferenceText", ""),
            }
    return None


def dimensions_mm(dim_text: str) -> dict | None:
    """'31 1/2x11x79 1/2 "' -> mm dict, from IKEA's imperial measure text."""
    if not dim_text:
        return None
    parts = re.findall(r"(\d+(?:\s\d+/\d+)?|\d+/\d+)", dim_text)
    if len(parts) < 3:
        return None
    def frac(v: str) -> float:
        v = v.strip()
        if "/" in v:
            if " " in v:
                whole, f = v.split()
                n, d = f.split("/")
                return float(whole) + float(n) / float(d)
            n, d = v.split("/")
            return float(n) / float(d)
        return float(v)
    w, h, dpt = (frac(p) for p in parts[:3])
    return {"w": round(w * 25.4), "h": round(h * 25.4), "d": round(dpt * 25.4)}


def extract_reference(pdf_path: Path) -> dict | None:
    sys.path.insert(0, str(REPO_ROOT))
    from scripts.extract_ikea_manual import extract_manual_reference

    try:
        return extract_manual_reference(pdf_path, hardware_page=3)
    except Exception as e:
        return {"error": str(e)}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="")
    args = ap.parse_args()

    catalog: dict = {}
    if CATALOG_PATH.is_file():
        catalog = json.loads(CATALOG_PATH.read_text())

    targets = [args.only] if args.only else [s for s, d in PRODUCTS.items() if not d.get("done")]
    if not targets:
        print("all products fetched; catalog:")
        print(json.dumps({k: v["name"] for k, v in catalog.items()}, indent=1))
        return 0

    for slug in targets:
        meta = PRODUCTS.get(slug)
        if not meta:
            print(f"unknown product {slug}")
            continue
        print(f"→ {slug} ({meta['name']})")
        try:
            found = search_product(meta["name"], meta["type"])
            dims = dimensions_mm(found["dimensions"]) if found else None
            page_slug = found["url"].rsplit("/p/", 1)[-1].rstrip("/") if found else meta["page"]
            url = manual_url_for(page_slug)
            if not url:
                url = manual_url_for(meta["page"])
            if not url:
                print("   no manual link on page; skipping")
                continue
            dest_dir = OUT_DIR / slug
            dest_dir.mkdir(parents=True, exist_ok=True)
            pdf_path = dest_dir / f"{slug}.pdf"
            pdf_path.write_bytes(fetch(url))
            ref = extract_reference(pdf_path)
            entry = {
                "name": meta["name"],
                "type": meta["type"],
                "manualUrl": url,
                "pdf": str(pdf_path.relative_to(REPO_ROOT)),
            }
            if dims:
                entry["dimensionsMm"] = dims
                entry["dimensionsText"] = found["dimensions"]
            if ref:
                entry["hardware"] = ref.get("hardware", [])
                entry["hardwareTotals"] = ref.get("hardwareTotals", {})
                entry["stepPages"] = len(ref.get("stepFlow", []))
                if "error" in ref:
                    entry["error"] = ref["error"]
            catalog[slug] = entry
            hw = entry.get("hardwareTotals", {})
            print(f"   saved {pdf_path.name} — {hw.get('distinctParts', '?')} hardware parts, {hw.get('totalPieces', '?')} pieces")
        except Exception as e:
            print(f"   FAILED: {e}")

    CATALOG_PATH.write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n")
    print(f"catalog: {CATALOG_PATH} ({len(catalog)} products)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
