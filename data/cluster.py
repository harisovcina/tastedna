#!/usr/bin/env python3
"""
FlavorGraph Compound Clustering
Groups ingredients by compound profile similarity for chord diagram layout.
Assigns each ingredient a position angle (0-360) and cluster ID/label.
"""

import json
import numpy as np
from pathlib import Path
from collections import Counter, defaultdict
from scipy.cluster.hierarchy import linkage, fcluster
from scipy.spatial.distance import squareform

BASE = Path(__file__).parent
PROCESSED = BASE / "processed"


def main():
    # Load data
    with open(PROCESSED / "ingredients.json") as f:
        ingredients = json.load(f)
    with open(PROCESSED / "compounds.json") as f:
        compounds = json.load(f)

    print(f"Loaded {len(ingredients)} ingredients, {len(compounds)} compounds")

    # Build compound set per ingredient
    compound_sets = []
    all_compounds = set()
    for ingr in ingredients:
        s = set(ingr["compoundIds"])
        compound_sets.append(s)
        all_compounds.update(s)

    # Filter: skip ingredients with very few compounds (< 3) — they'd cluster poorly
    valid_mask = [len(s) >= 3 for s in compound_sets]
    valid_ingredients = [ing for ing, v in zip(ingredients, valid_mask) if v]
    valid_sets = [s for s, v in zip(compound_sets, valid_mask) if v]
    print(f"Ingredients with >= 3 compounds: {len(valid_ingredients)} "
          f"(excluded {len(ingredients) - len(valid_ingredients)})")

    n = len(valid_ingredients)

    # Compute pairwise Jaccard distance matrix
    print("Computing Jaccard distance matrix...")
    dist_matrix = np.zeros((n, n))
    for i in range(n):
        for j in range(i + 1, n):
            intersection = len(valid_sets[i] & valid_sets[j])
            union = len(valid_sets[i] | valid_sets[j])
            jaccard_sim = intersection / union if union > 0 else 0
            dist = 1.0 - jaccard_sim
            dist_matrix[i, j] = dist
            dist_matrix[j, i] = dist

    # Hierarchical clustering
    print("Running hierarchical clustering...")
    condensed = squareform(dist_matrix)
    Z = linkage(condensed, method="ward")

    # Cut into clusters — aim for 10-15 clusters for visual clarity
    n_clusters = 12
    cluster_labels = fcluster(Z, t=n_clusters, criterion="maxclust")

    # Determine cluster label names from dominant flavor profiles
    compound_lookup = {c["id"]: c for c in compounds}

    cluster_info = {}
    for cluster_id in range(1, n_clusters + 1):
        members = [valid_ingredients[i] for i, c in enumerate(cluster_labels) if c == cluster_id]

        # Aggregate flavor profiles across all compounds in this cluster
        flavor_counts = Counter()
        category_counts = Counter()
        for ingr in members:
            for cid in ingr["compoundIds"]:
                if cid in compound_lookup:
                    for fp in compound_lookup[cid]["flavorProfile"]:
                        flavor_counts[fp] += 1
            category_counts[ingr["category"]] += 1

        top_flavors = [f for f, _ in flavor_counts.most_common(3)]
        top_category = category_counts.most_common(1)[0][0] if category_counts else "mixed"

        # Generate descriptive label
        label = f"{', '.join(top_flavors)} ({top_category})"
        cluster_info[cluster_id] = {
            "label": label,
            "size": len(members),
            "top_flavors": top_flavors,
            "top_category": top_category,
        }

    # Print cluster summary
    print(f"\n{'='*60}")
    print(f"Clusters ({n_clusters}):")
    print(f"{'='*60}")
    for cid in sorted(cluster_info.keys()):
        info = cluster_info[cid]
        members = [valid_ingredients[i]["name"] for i, c in enumerate(cluster_labels) if c == cid]
        print(f"\n  Cluster {cid}: {info['label']} ({info['size']} ingredients)")
        print(f"    Sample: {members[:8]}")

    # Assign circular positions within clusters
    # Order clusters around the circle, then order ingredients within each cluster
    # Use the dendrogram leaf order for smooth transitions
    from scipy.cluster.hierarchy import leaves_list
    leaf_order = leaves_list(Z)

    # Assign angles based on leaf order (0-360)
    angle_step = 360.0 / n
    position_map = {}  # valid index -> angle
    for rank, valid_idx in enumerate(leaf_order):
        position_map[valid_idx] = round(rank * angle_step, 2)

    # Update ingredients with cluster info and position
    # For excluded ingredients (< 3 compounds), assign them to nearest cluster
    valid_idx = 0
    for i, ingr in enumerate(ingredients):
        if valid_mask[i]:
            cidx = valid_idx
            ingr["chordPosition"] = position_map[cidx]
            ingr["clusterId"] = int(cluster_labels[cidx])
            ingr["clusterLabel"] = cluster_info[int(cluster_labels[cidx])]["label"]
            valid_idx += 1
        else:
            # Place excluded ingredients at end, cluster 0
            ingr["chordPosition"] = 0.0
            ingr["clusterId"] = 0
            ingr["clusterLabel"] = "few compounds"

    # Re-assign positions for cluster-0 ingredients to avoid overlap at 0
    excluded = [ing for ing in ingredients if ing["clusterId"] == 0]
    if excluded:
        # Spread them in a small arc
        arc_start = 360.0
        arc_step = 0.1
        for idx, ingr in enumerate(excluded):
            ingr["chordPosition"] = round(arc_start - (idx + 1) * arc_step, 2)

    # Save updated ingredients
    with open(PROCESSED / "ingredients.json", "w") as f:
        json.dump(ingredients, f, indent=2)
    print(f"\nSaved updated ingredients.json with cluster info")

    # Verification
    print("\n--- Verification ---")
    has_position = sum(1 for i in ingredients if "chordPosition" in i)
    has_cluster = sum(1 for i in ingredients if "clusterId" in i)
    print(f"  Ingredients with chordPosition: {has_position}/{len(ingredients)}")
    print(f"  Ingredients with clusterId: {has_cluster}/{len(ingredients)}")

    # Sanity check: are similar things near each other?
    print("\n--- Sanity Check: Citrus Fruits ---")
    citrus = [i for i in ingredients if i["category"] == "fruit citrus"]
    for c in citrus:
        print(f"  {c['name']}: cluster={c['clusterId']}, pos={c['chordPosition']}°")

    print("\n--- Sanity Check: Herbs ---")
    herbs = [i for i in ingredients if i["category"] == "herb"][:8]
    for h in herbs:
        print(f"  {h['name']}: cluster={h['clusterId']}, pos={h['chordPosition']}°")

    print("\n--- Sanity Check: Fish ---")
    fish = [i for i in ingredients if i["category"] == "fish"][:8]
    for fi in fish:
        print(f"  {fi['name']}: cluster={fi['clusterId']}, pos={fi['chordPosition']}°")


if __name__ == "__main__":
    main()
