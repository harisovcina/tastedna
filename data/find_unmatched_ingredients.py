#!/usr/bin/env python3
"""
TasteDNA — Find Recipe Ingredients Missing from the 936 Ingredient Database
============================================================================
Parses the NER column from 2.2M RecipeNLG recipes and identifies ingredient
names that don't match any of the 936 known ingredients (or their aliases).

Outputs:
  - data/processed/unmatched-recipe-ingredients.json  (full list, name → count)

Usage:
  python find_unmatched_ingredients.py
"""

from __future__ import annotations

import ast
import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path

BASE = Path(__file__).parent
RAW_CSV = BASE / "raw" / "recipenlg" / "full_dataset.csv"
INGREDIENTS_IN = BASE / "processed" / "ingredients.json"
OUTPUT = BASE / "processed" / "unmatched-recipe-ingredients.json"


def normalize(name: str) -> str:
    """Normalize ingredient name for matching."""
    name = name.lower().strip().replace("_", " ")
    return re.sub(r"\s+", " ", name)


def build_known_names(ingredients: list[dict]) -> set[str]:
    """Build a set of all known ingredient names + aliases (normalized)."""
    known = set()
    for ing in ingredients:
        known.add(normalize(ing["name"]))
        for alias in ing.get("aliases", []):
            known.add(normalize(alias))
    return known


def main() -> None:
    if not RAW_CSV.exists():
        print(f"ERROR: Recipe CSV not found at {RAW_CSV}")
        print("Download from https://recipenlg.cs.put.poznan.pl/dataset")
        sys.exit(1)

    # Load known ingredients
    with open(INGREDIENTS_IN) as f:
        ingredients = json.load(f)
    known = build_known_names(ingredients)
    print(f"Known ingredient names (incl aliases): {len(known)}")

    # Parse NER column from recipes CSV
    unmatched: Counter[str] = Counter()
    total_recipes = 0
    total_ner_tokens = 0

    with open(RAW_CSV, "r", encoding="utf-8", errors="replace") as f:
        reader = csv.reader(f)
        header = next(reader)
        ner_idx = header.index("NER") if "NER" in header else -1
        if ner_idx < 0:
            print("ERROR: NER column not found in CSV")
            sys.exit(1)

        for row in reader:
            total_recipes += 1
            if total_recipes % 500_000 == 0:
                print(f"  processed {total_recipes:,} recipes...")
            if ner_idx >= len(row):
                continue
            try:
                ner_items = ast.literal_eval(row[ner_idx])
            except Exception:
                continue
            for item in ner_items:
                n = normalize(item)
                total_ner_tokens += 1
                if n not in known:
                    unmatched[n] += 1

    print(f"Total recipes: {total_recipes:,}")
    print(f"Total NER tokens: {total_ner_tokens:,}")
    print(f"Unique unmatched ingredients: {len(unmatched):,}")

    # Save results
    results = sorted(unmatched.items(), key=lambda x: -x[1])
    with open(OUTPUT, "w") as f:
        json.dump(results, f, indent=2)
    print(f"Saved to {OUTPUT}")

    # Print top 50
    print("\nTop 50 unmatched (count | name):")
    for name, count in results[:50]:
        print(f"  {count:>8,}  {name}")


if __name__ == "__main__":
    main()
