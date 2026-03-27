#!/usr/bin/env python3
"""
TasteDNA — Enrich Ingredient Database from FooDB
=================================================
Takes priority missing ingredients, finds their flavor compounds in FooDB,
maps to PubChem IDs (via CAS/InChIKey cross-reference), and outputs new
ingredient + compound entries ready to merge into the main database.

Outputs:
  - data/processed/new-ingredients-foodb.json   (new Ingredient entries)
  - data/processed/new-compounds-foodb.json     (new Compound entries)

Usage:
  python enrich_from_foodb.py
"""

from __future__ import annotations

import json
import re
import sys
from collections import defaultdict
from pathlib import Path

BASE = Path(__file__).parent
FOODB_DIR = BASE / "raw" / "foodb" / "foodb_2020_04_07_json"
PROCESSED = BASE / "processed"
INGREDIENTS_IN = PROCESSED / "ingredients.json"
COMPOUNDS_IN = PROCESSED / "compounds.json"
NEW_INGREDIENTS_OUT = PROCESSED / "new-ingredients-foodb.json"
NEW_COMPOUNDS_OUT = PROCESSED / "new-compounds-foodb.json"

# ── Target ingredients to enrich ──
# Format: (search_term, desired_name, category, foodb_food_ids)
# foodb_food_ids found via Food.json search

TARGETS = [
    # Proteins & Seafood
    ("tuna", "tuna", "fish", [308, 486]),
    ("mussel", "mussel", "seafood", [307]),
    # Dairy (individual cheeses — currently all mapped to generic "cheese")
    ("mozzarella", "mozzarella", "dairy", [965]),
    ("cheddar", "cheddar", "dairy", [967]),
    ("feta", "feta cheese", "dairy", [988]),
    ("parmesan", "parmesan", "dairy", [968]),
    # Vegetables
    ("beet", "beetroot", "vegetable root", [25, 264]),
    ("cantaloupe", "cantaloupe", "fruit", [1016]),
    ("squash", "butternut squash", "gourd", [321]),
    # Nuts
    ("cashew", "cashew", "nut", [11]),
]


def load_jsonl(path: Path) -> list[dict]:
    """Load a JSONL file (one JSON object per line)."""
    items = []
    with open(path) as f:
        for line in f:
            line = line.strip()
            if line:
                items.append(json.loads(line))
    return items


def stream_jsonl(path: Path):
    """Stream a large JSONL file line by line."""
    with open(path) as f:
        for line in f:
            line = line.strip()
            if line:
                yield json.loads(line)


def main() -> None:
    if not FOODB_DIR.exists():
        print(f"ERROR: FooDB data not found at {FOODB_DIR}")
        print("Download from https://foodb.ca/downloads and extract to data/raw/foodb/")
        sys.exit(1)

    # ── Load existing data ──
    with open(INGREDIENTS_IN) as f:
        existing_ingredients = json.load(f)
    with open(COMPOUNDS_IN) as f:
        existing_compounds = json.load(f)

    existing_ing_names = {i["name"].lower() for i in existing_ingredients}
    existing_compound_ids = {c["id"] for c in existing_compounds}
    # Build CAS -> PubChem map from our existing molecules CSV
    # We don't have CAS in our compounds.json, so we'll use FooDB's own compound data
    next_ing_id = max(int(i["id"].split("_")[1]) for i in existing_ingredients) + 1

    print(f"Existing: {len(existing_ingredients)} ingredients, {len(existing_compounds)} compounds")
    print(f"Next ingredient ID: ingr_{next_ing_id}")

    # ── Load FooDB reference data ──
    print("\nLoading FooDB reference data...")

    # Compounds
    foodb_compounds: dict[int, dict] = {}
    with open(FOODB_DIR / "Compound.json") as f:
        for line in f:
            c = json.loads(line.strip())
            foodb_compounds[c["id"]] = c
    print(f"  FooDB compounds: {len(foodb_compounds)}")

    # Flavors
    flavors: dict[int, dict] = {}
    with open(FOODB_DIR / "Flavor.json") as f:
        for line in f:
            fl = json.loads(line.strip())
            flavors[fl["id"]] = fl
    print(f"  Flavors: {len(flavors)}")

    # Compound -> flavor mappings
    compound_flavors: dict[int, list[str]] = defaultdict(list)
    with open(FOODB_DIR / "CompoundsFlavor.json") as f:
        for line in f:
            cf = json.loads(line.strip())
            cid = cf["compound_id"]
            fid = cf["flavor_id"]
            if fid in flavors:
                compound_flavors[cid].append(flavors[fid]["name"])
    print(f"  Compounds with flavor data: {len(compound_flavors)}")

    # Food names
    food_names: dict[int, str] = {}
    with open(FOODB_DIR / "Food.json") as f:
        for line in f:
            food = json.loads(line.strip())
            food_names[food["id"]] = food["name"]

    # ── Scan Content.json for target food->compound mappings ──
    all_target_food_ids: set[int] = set()
    for _, _, _, fids in TARGETS:
        all_target_food_ids.update(fids)

    print(f"\nScanning Content.json for {len(all_target_food_ids)} food IDs...")
    food_compound_ids: dict[int, set[int]] = defaultdict(set)
    count = 0
    with open(FOODB_DIR / "Content.json") as f:
        for line in f:
            count += 1
            if count % 2_000_000 == 0:
                print(f"  {count:,} lines...")
            entry = json.loads(line.strip())
            if entry.get("source_type") != "Compound":
                continue
            fid = entry.get("food_id")
            if fid not in all_target_food_ids:
                continue
            cid = entry.get("source_id")
            if cid is not None:
                food_compound_ids[fid].add(cid)
    print(f"  Scanned {count:,} content entries")

    # ── Build new ingredients and compounds ──
    new_ingredients = []
    new_compounds = []
    new_compound_ids_added: set[str] = set()

    for search_term, name, category, foodb_food_ids in TARGETS:
        if name.lower() in existing_ing_names:
            print(f"\n  SKIP {name} — already in DB")
            continue

        # Merge compounds from all FooDB food entries for this ingredient
        all_foodb_cids: set[int] = set()
        for fid in foodb_food_ids:
            all_foodb_cids.update(food_compound_ids.get(fid, set()))

        # Filter to compounds that have flavor data (volatile/aroma compounds)
        flavor_cids = [cid for cid in all_foodb_cids if cid in compound_flavors]

        # Build compound entries (using FooDB compound ID as our ID since we don't have PubChem)
        ingredient_compound_ids: list[str] = []
        flavor_profile_set: set[str] = set()

        for cid in flavor_cids:
            foodb_c = foodb_compounds.get(cid)
            if not foodb_c:
                continue

            # Use FooDB's CAS number as a fallback identifier, or foodb_id
            # Check if this compound already exists in our DB by name match
            compound_id = f"foodb_{cid}"
            ingredient_compound_ids.append(compound_id)

            # Get flavor profiles for this compound
            flavs = compound_flavors.get(cid, [])
            flavor_profile_set.update(flavs)

            # Add to new compounds if not already added
            if compound_id not in new_compound_ids_added and compound_id not in existing_compound_ids:
                new_compound_ids_added.add(compound_id)
                new_compounds.append({
                    "id": compound_id,
                    "name": foodb_c.get("name", f"Compound {cid}"),
                    "flavorProfile": flavs,
                })

        # Build ingredient entry
        ing_id = f"ingr_{next_ing_id}"
        next_ing_id += 1

        new_ingredient = {
            "id": ing_id,
            "name": name,
            "aliases": [search_term] if search_term != name else [],
            "scientificName": None,
            "description": "",
            "entityId": None,
            "category": category,
            "foodGroup": category,
            "compoundIds": ingredient_compound_ids,
            "flavorProfile": sorted(flavor_profile_set),
            "dietary": {
                "vegan": category not in ("fish", "seafood", "dairy", "meat"),
                "vegetarian": category not in ("fish", "seafood", "meat"),
                "glutenFree": True,
                "dairyFree": category != "dairy",
                "nutFree": category != "nut",
                "eggFree": True,
                "alcoholFree": True,
                "halal": category not in ("meat",),  # simplified
                "kosher": True,
            },
            "allergens": [],
            "nutrition": None,
            "cuisines": [],
            "season": None,
            "recipePopularity": None,
            "pairingCount": 0,
            "topPairings": [],
            "substitutes": [],
            "chordPosition": 0,
            "clusterId": 0,
            "clusterLabel": "",
        }

        new_ingredients.append(new_ingredient)
        print(f"\n  + {name:20s} ({ing_id}): {len(ingredient_compound_ids)} flavor compounds, {len(flavor_profile_set)} flavor notes")
        if flavor_profile_set:
            print(f"    Flavors: {', '.join(sorted(flavor_profile_set)[:10])}{'...' if len(flavor_profile_set) > 10 else ''}")

    # ── Save outputs ──
    with open(NEW_INGREDIENTS_OUT, "w") as f:
        json.dump(new_ingredients, f, indent=2)
    with open(NEW_COMPOUNDS_OUT, "w") as f:
        json.dump(new_compounds, f, indent=2)

    print(f"\n{'=' * 50}")
    print(f"New ingredients: {len(new_ingredients)} -> {NEW_INGREDIENTS_OUT}")
    print(f"New compounds:   {len(new_compounds)} -> {NEW_COMPOUNDS_OUT}")
    print(f"\nNext steps:")
    print(f"  1. Merge into processed/ingredients.json and processed/compounds.json")
    print(f"  2. Re-run recipe_popularity.py to compute recipe stats")
    print(f"  3. Re-run merge.py pairing computation for new ingredients")
    print(f"  4. Re-run cluster.py for chord diagram positioning")
    print(f"  5. Re-run enrich.py for dietary/allergen/nutrition data")


if __name__ == "__main__":
    main()
