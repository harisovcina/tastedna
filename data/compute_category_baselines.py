#!/usr/bin/env python3
"""
Compute Category-Pair Baseline Compound Overlap Scores
========================================================
Analyzes all pairings to determine average compound overlap for each
combination of food categories (e.g., fruit-vegetable, spice-herb, etc.).

This data is used in the UI to provide context like:
  "97 shared compounds — exceptionally high for vegetable-fruit pairings"
  "35 shared compounds — typical for spice-spice pairings"

Output:
  - processed/category-baselines.json

Usage:
  python compute_category_baselines.py
"""

from __future__ import annotations

import json
import statistics
from collections import defaultdict
from pathlib import Path

# ── Paths ──

BASE = Path(__file__).parent
OUTPUT = BASE / "processed"

INGREDIENTS_PATH = OUTPUT / "ingredients.json"
PAIRINGS_PATH = OUTPUT / "pairings.json"
OUTPUT_PATH = OUTPUT / "category-baselines.json"

# ── Load Data ──

print("Loading ingredients...")
with open(INGREDIENTS_PATH, "r") as f:
    ingredients_raw = json.load(f)

# Build ingredient lookup by ID
ingredients_by_id = {ing["id"]: ing for ing in ingredients_raw}

print(f"Loaded {len(ingredients_by_id)} ingredients")

print("Loading pairings...")
with open(PAIRINGS_PATH, "r") as f:
    pairings_raw = json.load(f)

print(f"Loaded {len(pairings_raw)} pairings")

# ── Compute Category-Pair Stats ──

# Group overlap scores by category pair
# Key: tuple of sorted (cat1, cat2)
# Value: list of overlap scores
category_pair_overlaps = defaultdict(list)
category_pair_counts = defaultdict(int)

for pairing in pairings_raw:
    ing1_id = pairing["ingredientA"]
    ing2_id = pairing["ingredientB"]

    ing1 = ingredients_by_id.get(ing1_id)
    ing2 = ingredients_by_id.get(ing2_id)

    if not ing1 or not ing2:
        continue

    cat1 = ing1.get("category", "unknown")
    cat2 = ing2.get("category", "unknown")

    # Sort categories to treat (fruit, vegetable) same as (vegetable, fruit)
    cat_pair = tuple(sorted([cat1, cat2]))

    overlap_score = pairing.get("overlapScore", 0.0)

    category_pair_overlaps[cat_pair].append(overlap_score)
    category_pair_counts[cat_pair] += 1

# ── Calculate Statistics ──

baselines = {}

for cat_pair, scores in category_pair_overlaps.items():
    cat1, cat2 = cat_pair

    if len(scores) < 5:
        # Skip category pairs with too few pairings
        continue

    mean_overlap = statistics.mean(scores)
    median_overlap = statistics.median(scores)
    stdev_overlap = statistics.stdev(scores) if len(scores) > 1 else 0.0

    # Percentiles for context labels
    scores_sorted = sorted(scores)
    p25 = scores_sorted[int(len(scores) * 0.25)]
    p75 = scores_sorted[int(len(scores) * 0.75)]
    p90 = scores_sorted[int(len(scores) * 0.90)]

    baselines[f"{cat1}:{cat2}"] = {
        "categories": [cat1, cat2],
        "pairingCount": len(scores),
        "mean": round(mean_overlap, 4),
        "median": round(median_overlap, 4),
        "stdev": round(stdev_overlap, 4),
        "percentiles": {
            "p25": round(p25, 4),
            "p75": round(p75, 4),
            "p90": round(p90, 4),
        }
    }

# ── Save Results ──

with open(OUTPUT_PATH, "w") as f:
    json.dump(baselines, f, indent=2)

print(f"\n✓ Computed baselines for {len(baselines)} category pairs")
print(f"  Saved to {OUTPUT_PATH}")

# ── Print Summary ──

print("\n── Top 10 Highest Average Overlaps ──\n")
sorted_baselines = sorted(
    baselines.items(),
    key=lambda x: x[1]["mean"],
    reverse=True
)

for key, data in sorted_baselines[:10]:
    cat1, cat2 = data["categories"]
    print(f"  {cat1:20s} × {cat2:20s}  →  {data['mean']:.3f}  (n={data['pairingCount']})")

print("\n── Top 10 Lowest Average Overlaps ──\n")
for key, data in sorted_baselines[-10:]:
    cat1, cat2 = data["categories"]
    print(f"  {cat1:20s} × {cat2:20s}  →  {data['mean']:.3f}  (n={data['pairingCount']})")

print("\n── Most Common Category Pairs ──\n")
sorted_by_count = sorted(
    baselines.items(),
    key=lambda x: x[1]["pairingCount"],
    reverse=True
)

for key, data in sorted_by_count[:10]:
    cat1, cat2 = data["categories"]
    print(f"  {cat1:20s} × {cat2:20s}  →  {data['pairingCount']:5d} pairings  (μ={data['mean']:.3f})")
