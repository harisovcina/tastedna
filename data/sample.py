#!/usr/bin/env python3
"""
Generate a 30-ingredient development sample from the full FlavorGraph dataset.
Picks diverse ingredients across clusters with well-known items + surprises.
"""

import json
from pathlib import Path
from collections import defaultdict

BASE = Path(__file__).parent
PROCESSED = BASE / "processed"

# Hand-picked ingredients for diversity and recognition
# Must include well-known items + some with surprising connections
MUST_INCLUDE = [
    "lemon", "garlic", "chocolate", "vanilla", "basil",
    "cinnamon", "coffee", "tomato", "ginger", "cheese",
    "apple", "strawberry", "salmon", "beef", "olive oil",
    "honey", "butter", "onion", "black pepper", "rosemary",
    "wine", "beer", "shrimp", "coconut", "peanut",
    "banana", "mushroom", "soy sauce", "mint", "chili pepper",
]


def main():
    with open(PROCESSED / "ingredients.json") as f:
        ingredients = json.load(f)
    with open(PROCESSED / "compounds.json") as f:
        compounds = json.load(f)
    with open(PROCESSED / "pairings.json") as f:
        pairings = json.load(f)

    # Build name lookup (case-insensitive)
    name_lookup = {}
    for ingr in ingredients:
        name_lookup[ingr["name"].lower()] = ingr

    # Find matching ingredients
    selected = []
    selected_ids = set()
    missing = []

    for name in MUST_INCLUDE:
        if name in name_lookup:
            ingr = name_lookup[name]
            selected.append(ingr)
            selected_ids.add(ingr["id"])
        else:
            # Try partial match
            matches = [i for i in ingredients if name in i["name"].lower()]
            if matches:
                ingr = matches[0]
                if ingr["id"] not in selected_ids:
                    selected.append(ingr)
                    selected_ids.add(ingr["id"])
                    print(f"  Partial match: '{name}' -> '{ingr['name']}'")
            else:
                missing.append(name)

    if missing:
        print(f"  Missing ingredients: {missing}")
        # Fill with high-compound-count alternatives
        remaining = [i for i in ingredients if i["id"] not in selected_ids and len(i["compoundIds"]) >= 10]
        remaining.sort(key=lambda i: len(i["compoundIds"]), reverse=True)
        for ingr in remaining:
            if len(selected) >= 30:
                break
            selected.append(ingr)
            selected_ids.add(ingr["id"])
            print(f"  Added alternative: {ingr['name']} ({len(ingr['compoundIds'])} compounds)")

    # Check cluster coverage
    cluster_counts = defaultdict(int)
    for ingr in selected:
        cluster_counts[ingr["clusterId"]] += 1

    print(f"\nSelected {len(selected)} ingredients")
    print(f"Cluster coverage: {dict(sorted(cluster_counts.items()))}")

    # If any non-zero cluster has 0 coverage, try to swap in an ingredient
    all_clusters = set(i["clusterId"] for i in ingredients if i["clusterId"] != 0)
    uncovered = all_clusters - set(cluster_counts.keys())
    if uncovered:
        print(f"Uncovered clusters: {uncovered}")
        for cid in uncovered:
            candidates = [i for i in ingredients if i["clusterId"] == cid
                          and i["id"] not in selected_ids
                          and len(i["compoundIds"]) >= 5]
            candidates.sort(key=lambda i: len(i["compoundIds"]), reverse=True)
            if candidates and len(selected) < 35:  # Allow slightly over 30 for coverage
                ingr = candidates[0]
                selected.append(ingr)
                selected_ids.add(ingr["id"])
                print(f"  Added for cluster {cid}: {ingr['name']}")

    # Filter compounds to only those in selected ingredients
    selected_compound_ids = set()
    for ingr in selected:
        selected_compound_ids.update(ingr["compoundIds"])

    sample_compounds = [c for c in compounds if c["id"] in selected_compound_ids]

    # Filter pairings to only pairs between selected ingredients
    sample_pairings = [
        p for p in pairings
        if p["ingredientA"] in selected_ids and p["ingredientB"] in selected_ids
    ]

    print(f"Sample compounds: {len(sample_compounds)}")
    print(f"Sample pairings: {len(sample_pairings)}")

    # Show interesting connections
    id_to_name = {i["id"]: i["name"] for i in selected}
    print(f"\n--- Interesting Connections ---")
    sample_pairings.sort(key=lambda p: p["overlapScore"], reverse=True)
    for p in sample_pairings[:10]:
        a = id_to_name.get(p["ingredientA"], p["ingredientA"])
        b = id_to_name.get(p["ingredientB"], p["ingredientB"])
        cuisines = list(p["cuisineFrequency"].keys())[:3]
        print(f"  {a} <-> {b}: overlap={p['overlapScore']}, "
              f"shared={len(p['sharedCompounds'])}, cuisines={cuisines}")

    # Also show some surprising low-overlap connections
    print(f"\n--- Surprising Connections (moderate overlap) ---")
    moderate = [p for p in sample_pairings if 0.05 < p["overlapScore"] < 0.15]
    moderate.sort(key=lambda p: len(p.get("cuisineFrequency", {})), reverse=True)
    for p in moderate[:5]:
        a = id_to_name.get(p["ingredientA"], p["ingredientA"])
        b = id_to_name.get(p["ingredientB"], p["ingredientB"])
        print(f"  {a} <-> {b}: overlap={p['overlapScore']}, "
              f"shared={len(p['sharedCompounds'])}")

    # Save sample files
    with open(PROCESSED / "sample-ingredients.json", "w") as f:
        json.dump(selected, f, indent=2)
    with open(PROCESSED / "sample-compounds.json", "w") as f:
        json.dump(sample_compounds, f, indent=2)
    with open(PROCESSED / "sample-pairings.json", "w") as f:
        json.dump(sample_pairings, f, indent=2)

    print(f"\nSaved sample files to {PROCESSED}")

    # Show final ingredient list
    print(f"\n--- Final 30 Ingredients ---")
    for ingr in sorted(selected, key=lambda i: i["chordPosition"]):
        print(f"  {ingr['name']:25s} cluster={ingr['clusterId']:2d}  "
              f"pos={ingr['chordPosition']:6.1f}°  compounds={len(ingr['compoundIds'])}")


if __name__ == "__main__":
    main()
