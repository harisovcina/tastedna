#!/usr/bin/env python3
"""
TasteDNA — Unified Compound Registry Builder
=============================================
Creates a single source of truth for all flavor compounds, keyed by PubChem CID.

Resolves the ID collision problem by:
1. Loading FlavorDB compounds (already PubChem CIDs)
2. Fetching InChIKeys from PubChem API for cross-referencing
3. Matching FooDB compounds → PubChem CIDs via InChIKey, CAS, or name
4. Fetching PubChem CIDs for FooDB-only compounds via InChIKey lookup

Outputs:
  - processed/compound-registry.json   — canonical compound data keyed by PubChem CID
  - processed/foodb_to_pubchem.json    — FooDB internal ID → PubChem CID mapping
  - processed/cache/pubchem_*.json     — cached API responses

Usage:
  python build_compound_registry.py
"""

from __future__ import annotations

import csv
import json
import time
import urllib.request
import urllib.parse
import re
from collections import defaultdict
from pathlib import Path

BASE = Path(__file__).parent
RAW = BASE / "raw"
FLAVORDB_DIR = RAW / "flavordb"
FOODB_DIR = RAW / "foodb" / "foodb_2020_04_07_json"
PROCESSED = BASE / "processed"
CACHE_DIR = PROCESSED / "cache"
CACHE_DIR.mkdir(parents=True, exist_ok=True)

PUBCHEM_BASE = "https://pubchem.ncbi.nlm.nih.gov/rest/pug"
BATCH_SIZE = 100
RATE_LIMIT_DELAY = 0.3  # seconds between API calls

# ── PubChem API helpers ──

def _pubchem_get(url: str) -> dict | None:
    """Make a PubChem API request with error handling."""
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "TasteDNA/1.0"})
        with urllib.request.urlopen(req, timeout=15) as resp:
            return json.loads(resp.read())
    except Exception as e:
        print(f"    API error: {e}")
        return None


def _pubchem_post(url: str, body: str) -> dict | None:
    """Make a PubChem API POST request."""
    try:
        data = body.encode("utf-8")
        req = urllib.request.Request(url, data=data, method="POST",
                                     headers={"User-Agent": "TasteDNA/1.0",
                                              "Content-Type": "application/x-www-form-urlencoded"})
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.loads(resp.read())
    except Exception as e:
        print(f"    API error: {e}")
        return None


def fetch_inchikeys_for_cids(cids: list[str]) -> dict[str, str]:
    """Batch-fetch InChIKeys for PubChem CIDs. Returns {cid: inchikey}. Cached."""
    cache_path = CACHE_DIR / "pubchem_cid_to_inchikey.json"
    cache: dict[str, str] = {}
    if cache_path.exists():
        with open(cache_path) as f:
            cache = json.load(f)

    uncached = [c for c in cids if c not in cache]
    if uncached:
        print(f"  Fetching InChIKeys for {len(uncached)} CIDs ({len(cache)} cached)...")
        for i in range(0, len(uncached), BATCH_SIZE):
            batch = uncached[i:i + BATCH_SIZE]
            url = f"{PUBCHEM_BASE}/compound/cid/{','.join(batch)}/property/InChIKey/JSON"
            data = _pubchem_get(url)
            if data and "PropertyTable" in data:
                for prop in data["PropertyTable"]["Properties"]:
                    cache[str(prop["CID"])] = prop["InChIKey"]
            time.sleep(RATE_LIMIT_DELAY)
            if (i // BATCH_SIZE) % 5 == 0 and i > 0:
                print(f"    {i}/{len(uncached)}...")

        with open(cache_path, "w") as f:
            json.dump(cache, f)

    return {c: cache[c] for c in cids if c in cache}


def fetch_cids_for_inchikeys(inchikeys: list[str]) -> dict[str, str]:
    """Fetch PubChem CIDs for InChIKeys one at a time. Returns {inchikey: cid}. Cached."""
    cache_path = CACHE_DIR / "pubchem_inchikey_to_cid.json"
    cache: dict[str, str] = {}
    if cache_path.exists():
        with open(cache_path) as f:
            cache = json.load(f)

    uncached = [ik for ik in inchikeys if ik not in cache and ik]
    if uncached:
        print(f"  Fetching CIDs for {len(uncached)} InChIKeys ({len(cache)} cached)...")
        resolved = 0
        failed = 0
        for i, ik in enumerate(uncached):
            url = f"{PUBCHEM_BASE}/compound/inchikey/{urllib.parse.quote(ik)}/cids/JSON"
            data = _pubchem_get(url)
            if data and "IdentifierList" in data:
                cids = data["IdentifierList"].get("CID", [])
                if cids:
                    cache[ik] = str(cids[0])
                    resolved += 1
            else:
                failed += 1

            if (i + 1) % 100 == 0:
                print(f"    {i + 1}/{len(uncached)} ({resolved} resolved, {failed} failed)...")
                # Save cache periodically
                with open(cache_path, "w") as f:
                    json.dump(cache, f)

            time.sleep(RATE_LIMIT_DELAY)

        with open(cache_path, "w") as f:
            json.dump(cache, f)
        print(f"  Resolved: {resolved}, Failed: {failed}")

    return {ik: cache[ik] for ik in inchikeys if ik in cache}


# ── Main pipeline ──

def main() -> None:
    print("=" * 60)
    print("Building Unified Compound Registry")
    print("=" * 60)

    # ── Phase A: Load FlavorDB compounds ──
    print("\nPhase A: Loading FlavorDB compounds...")
    flavordb: dict[str, dict] = {}  # pubchem_cid -> {name, flavorProfile}
    with open(FLAVORDB_DIR / "molecules.csv") as f:
        reader = csv.DictReader(f)
        for row in reader:
            cid = row["pubchem id"].strip()
            name = row["common name"].strip()
            fp_raw = row["flavor profile"].strip()
            flavor_profile: list[str] = []
            if fp_raw and fp_raw != "set()":
                flavor_profile = [x.strip().strip("'\"") for x in fp_raw.strip("{}").split(",") if x.strip().strip("'\"")]
            flavordb[cid] = {"name": name, "flavorProfile": sorted(set(flavor_profile))}

    print(f"  FlavorDB: {len(flavordb)} compounds")

    # ── Phase B: Fetch InChIKeys for FlavorDB CIDs ──
    print("\nPhase B: Fetching InChIKeys from PubChem...")
    flavordb_cids = list(flavordb.keys())
    cid_to_inchikey = fetch_inchikeys_for_cids(flavordb_cids)
    print(f"  Got InChIKeys for {len(cid_to_inchikey)}/{len(flavordb_cids)} CIDs")

    # Build reverse: inchikey -> pubchem_cid (for FlavorDB compounds)
    inchikey_to_pubchem: dict[str, str] = {}
    for cid, ik in cid_to_inchikey.items():
        inchikey_to_pubchem[ik] = cid

    # ── Phase C: Build FooDB indices ──
    print("\nPhase C: Building FooDB indices...")
    foodb_by_id: dict[int, dict] = {}
    foodb_by_inchikey: dict[str, dict] = {}
    foodb_by_cas: dict[str, dict] = {}
    foodb_by_name: dict[str, dict] = {}

    with open(FOODB_DIR / "Compound.json") as f:
        for line in f:
            c = json.loads(line.strip())
            foodb_by_id[c["id"]] = c
            ik = (c.get("moldb_inchikey") or "").strip()
            if ik:
                foodb_by_inchikey[ik] = c
            cas = (c.get("cas_number") or "").strip()
            if cas:
                foodb_by_cas[cas] = c
            name = (c.get("name") or "").strip().lower()
            if name:
                foodb_by_name[name] = c

    print(f"  FooDB: {len(foodb_by_id)} compounds")
    print(f"    by InChIKey: {len(foodb_by_inchikey)}")
    print(f"    by CAS: {len(foodb_by_cas)}")
    print(f"    by name: {len(foodb_by_name)}")

    # Load FooDB flavor data
    foodb_flavors: dict[int, dict] = {}
    with open(FOODB_DIR / "Flavor.json") as f:
        for line in f:
            fl = json.loads(line.strip())
            foodb_flavors[fl["id"]] = fl

    foodb_compound_flavors: dict[int, list[str]] = defaultdict(list)
    with open(FOODB_DIR / "CompoundsFlavor.json") as f:
        for line in f:
            cf = json.loads(line.strip())
            if cf["flavor_id"] in foodb_flavors:
                foodb_compound_flavors[cf["compound_id"]].append(foodb_flavors[cf["flavor_id"]]["name"])

    flavor_active_foodb = set(foodb_compound_flavors.keys())
    print(f"    with flavor data: {len(flavor_active_foodb)}")

    # ── Phase D: Match FooDB → PubChem via InChIKey ──
    print("\nPhase D: Matching FooDB compounds to PubChem CIDs...")
    foodb_to_pubchem: dict[str, str] = {}  # str(foodb_id) -> pubchem_cid
    match_by_inchikey = 0
    match_by_cas = 0
    match_by_name = 0

    # Strategy 1: InChIKey match (gold standard)
    for ik, foodb_c in foodb_by_inchikey.items():
        if ik in inchikey_to_pubchem:
            foodb_to_pubchem[str(foodb_c["id"])] = inchikey_to_pubchem[ik]
            match_by_inchikey += 1

    print(f"  InChIKey matches: {match_by_inchikey}")

    # Strategy 2: Name match (for unmatched flavor-active FooDB compounds)
    flavordb_by_name = {v["name"].lower().strip(): cid for cid, v in flavordb.items()}
    for foodb_id in flavor_active_foodb:
        if str(foodb_id) in foodb_to_pubchem:
            continue
        foodb_c = foodb_by_id.get(foodb_id)
        if not foodb_c:
            continue
        name = (foodb_c.get("name") or "").strip().lower()
        if name in flavordb_by_name:
            foodb_to_pubchem[str(foodb_id)] = flavordb_by_name[name]
            match_by_name += 1

    print(f"  Name matches: {match_by_name}")
    print(f"  Total mapped: {len(foodb_to_pubchem)}")

    # ── Phase E: Fetch PubChem CIDs for unmatched FooDB flavor compounds ──
    print("\nPhase E: Resolving unmatched FooDB flavor compounds...")
    unmatched_foodb = []
    for foodb_id in flavor_active_foodb:
        if str(foodb_id) in foodb_to_pubchem:
            continue
        foodb_c = foodb_by_id.get(foodb_id)
        if not foodb_c:
            continue
        ik = (foodb_c.get("moldb_inchikey") or "").strip()
        if ik:
            unmatched_foodb.append((foodb_id, ik))

    print(f"  Unmatched FooDB flavor compounds with InChIKey: {len(unmatched_foodb)}")

    if unmatched_foodb:
        inchikeys_to_fetch = [ik for _, ik in unmatched_foodb]
        ik_to_cid = fetch_cids_for_inchikeys(inchikeys_to_fetch)
        resolved = 0
        for foodb_id, ik in unmatched_foodb:
            if ik in ik_to_cid:
                foodb_to_pubchem[str(foodb_id)] = ik_to_cid[ik]
                resolved += 1
        print(f"  Resolved via PubChem API: {resolved}")

    print(f"  Final FooDB→PubChem mapping: {len(foodb_to_pubchem)}")

    # ── Phase F: Build the unified registry ──
    print("\nPhase F: Building unified registry...")
    registry: dict[str, dict] = {}

    # Start with FlavorDB compounds
    for cid, data in flavordb.items():
        registry[cid] = {
            "name": data["name"],
            "flavorProfile": data["flavorProfile"],
            "sources": ["flavordb"],
        }

    # Merge FooDB flavor data into matched compounds
    merged_flavors = 0
    for foodb_id_str, pubchem_cid in foodb_to_pubchem.items():
        foodb_id = int(foodb_id_str)
        foodb_flavs = foodb_compound_flavors.get(foodb_id, [])

        if pubchem_cid in registry:
            # Merge flavor profiles
            existing_fp = set(registry[pubchem_cid]["flavorProfile"])
            new_fp = set(foodb_flavs)
            if new_fp - existing_fp:
                registry[pubchem_cid]["flavorProfile"] = sorted(existing_fp | new_fp)
                merged_flavors += 1
            if "foodb" not in registry[pubchem_cid]["sources"]:
                registry[pubchem_cid]["sources"].append("foodb")
        else:
            # New compound from FooDB
            foodb_c = foodb_by_id.get(foodb_id, {})
            registry[pubchem_cid] = {
                "name": foodb_c.get("name", f"FooDB_{foodb_id}"),
                "flavorProfile": sorted(set(foodb_flavs)),
                "sources": ["foodb"],
            }

    print(f"  Registry size: {len(registry)} compounds")
    print(f"  Merged flavor profiles: {merged_flavors}")
    print(f"  FlavorDB-only: {sum(1 for v in registry.values() if v['sources'] == ['flavordb'])}")
    print(f"  FooDB-only: {sum(1 for v in registry.values() if v['sources'] == ['foodb'])}")
    print(f"  Both sources: {sum(1 for v in registry.values() if len(v['sources']) > 1)}")

    # ── Phase G: Save outputs ──
    print("\nPhase G: Saving...")

    with open(PROCESSED / "compound-registry.json", "w") as f:
        json.dump(registry, f, indent=2)
    print(f"  compound-registry.json ({len(registry)} compounds)")

    with open(PROCESSED / "foodb_to_pubchem.json", "w") as f:
        json.dump(foodb_to_pubchem, f, indent=2)
    print(f"  foodb_to_pubchem.json ({len(foodb_to_pubchem)} mappings)")

    # Stats
    stats = {
        "flavordb_compounds": len(flavordb),
        "flavordb_with_inchikey": len(cid_to_inchikey),
        "foodb_compounds_total": len(foodb_by_id),
        "foodb_flavor_active": len(flavor_active_foodb),
        "foodb_matched_inchikey": match_by_inchikey,
        "foodb_matched_name": match_by_name,
        "foodb_matched_total": len(foodb_to_pubchem),
        "registry_size": len(registry),
    }
    with open(PROCESSED / "registry-stats.json", "w") as f:
        json.dump(stats, f, indent=2)

    print(f"\n{'=' * 60}")
    print("DONE!")
    print(f"{'=' * 60}")


if __name__ == "__main__":
    main()
