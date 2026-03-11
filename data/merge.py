#!/usr/bin/env python3
"""
FlavorGraph Data Merge Pipeline
Merges FlavorDB (compounds + flavor profiles) with FlavorNet (cuisine pairings)
into three JSON files: ingredients.json, compounds.json, pairings.json
"""

import csv
import json
import sqlite3
import re
from collections import defaultdict
from pathlib import Path
from rapidfuzz import fuzz, process

# Paths
BASE = Path(__file__).parent
RAW = BASE / "raw"
FLAVORDB_DIR = RAW / "flavordb"
FLAVORNET_DIR = RAW / "flavornet"
OUTPUT = BASE / "processed"
OUTPUT.mkdir(exist_ok=True)

# ─────────────────────────────────────────────
# 1. Load FlavorDB
# ─────────────────────────────────────────────

def load_flavordb():
    """Load FlavorDB ingredients and molecules."""
    # Load molecules (compounds)
    molecules = {}
    with open(FLAVORDB_DIR / "molecules.csv", "r") as f:
        reader = csv.DictReader(f)
        for row in reader:
            pubchem_id = row["pubchem id"].strip()
            name = row["common name"].strip()
            # Parse flavor profile from set-like string: "{'citrusy', 'floral'}"
            fp_raw = row["flavor profile"].strip()
            flavor_profile = []
            if fp_raw and fp_raw != "set()":
                fp_raw = fp_raw.strip("{}")
                flavor_profile = [x.strip().strip("'\"") for x in fp_raw.split(",") if x.strip().strip("'\"")]
            molecules[pubchem_id] = {
                "id": pubchem_id,
                "name": name,
                "flavorProfile": sorted(set(flavor_profile)),
            }

    # Load ingredients
    ingredients = []
    with open(FLAVORDB_DIR / "flavordb.csv", "r") as f:
        reader = csv.DictReader(f)
        for row in reader:
            name = row["alias"].strip()
            category = row["category"].strip()
            # Parse molecule IDs from set-like string: "{27457, 7976, ...}"
            mol_raw = row["molecules"].strip("{}")
            compound_ids = [m.strip() for m in mol_raw.split(",") if m.strip()]
            ingredients.append({
                "name": name,
                "category": category,
                "compoundIds": compound_ids,
            })

    print(f"FlavorDB: {len(ingredients)} ingredients, {len(molecules)} compounds")
    return ingredients, molecules


# ─────────────────────────────────────────────
# 2. Load FlavorNet
# ─────────────────────────────────────────────

# Cuisine name normalization map
CUISINE_NORMALIZE = {
    "asian": "Asian",
    "chinese": "Chinese",
    "western": "Western",
    "American": "American",
    "African": "African",
    "Asian": "Asian",
    "Austria": "Austrian",
    "Bangladesh": "Bangladeshi",
    "Belgium": "Belgian",
    "Cajun_Creole": "Cajun/Creole",
    "Canada": "Canadian",
    "Caribbean": "Caribbean",
    "Central_SouthAmerican": "Central & South American",
    "China": "Chinese",
    "Chinese": "Chinese",
    "East-African": "East African",
    "East_Asian": "East Asian",
    "Eastern-Europe": "Eastern European",
    "EasternEuropean_Russian": "Eastern European",
    "English_Scottish": "British",
    "France": "French",
    "French": "French",
    "German": "German",
    "Germany": "German",
    "Greek": "Greek",
    "India": "Indian",
    "Indian": "Indian",
    "Indonesia": "Indonesian",
    "Iran": "Iranian",
    "Irish": "Irish",
    "Israel": "Israeli",
    "Italian": "Italian",
    "Italy": "Italian",
    "Japan": "Japanese",
    "Japanese": "Japanese",
    "Jewish": "Jewish",
    "Korea": "Korean",
    "Korean": "Korean",
    "Lebanon": "Lebanese",
    "Malaysia": "Malaysian",
    "Mediterranean": "Mediterranean",
    "Mexican": "Mexican",
    "Mexico": "Mexican",
    "MiddleEastern": "Middle Eastern",
    "Moroccan": "Moroccan",
    "Netherlands": "Dutch",
    "North-African": "North African",
    "Pakistan": "Pakistani",
    "Philippines": "Filipino",
    "Portugal": "Portuguese",
    "Scandinavia": "Scandinavian",
    "Scandinavian": "Scandinavian",
    "South-African": "South African",
    "South-America": "South American",
    "Southern_SoulFood": "Southern/Soul Food",
    "Southwestern": "Southwestern",
    "Spain": "Spanish",
    "Spanish_Portuguese": "Iberian",
    "Switzerland": "Swiss",
    "Thai": "Thai",
    "Thailand": "Thai",
    "Turkey": "Turkish",
    "UK-and-Ireland": "British",
    "Vietnam": "Vietnamese",
    "Vietnamese": "Vietnamese",
    "West-African": "West African",
}


def load_flavornet():
    """Load FlavorNet ingredient pairings and cuisine data from SQLite."""
    conn = sqlite3.connect(str(FLAVORNET_DIR / "flavornet.db"))
    cur = conn.cursor()

    # Load ingredients
    cur.execute("SELECT id, name FROM ingredients")
    fn_ingredients = {row[0]: row[1] for row in cur.fetchall()}

    # Load cuisines
    cur.execute("SELECT id, name FROM cuisines")
    fn_cuisines = {row[0]: CUISINE_NORMALIZE.get(row[1], row[1]) for row in cur.fetchall()}

    # Load ingredient similarities (shared compound counts)
    cur.execute("SELECT ingr_zero, ingr_one, shared_fcs FROM ingredient_similarities")
    similarities = cur.fetchall()
    print(f"  Loaded {len(similarities)} ingredient pair similarities")

    # Load cuisine-level pairing frequency
    cur.execute("SELECT ingr_zero, ingr_one, cuisine, count FROM ingr_sims_in_cuisines")
    cuisine_pairings = cur.fetchall()
    print(f"  Loaded {len(cuisine_pairings)} cuisine-level pairings")

    # Build cuisine frequency lookup: (ingr_a, ingr_b) -> {cuisine: count}
    cuisine_freq = defaultdict(lambda: defaultdict(int))
    for iz, io, cid, count in cuisine_pairings:
        pair = (min(iz, io), max(iz, io))
        cuisine_name = fn_cuisines.get(cid, f"cuisine_{cid}")
        cuisine_freq[pair][cuisine_name] += count

    # Load recipe counts per ingredient per cuisine (for ingredient-cuisine association)
    cur.execute("""
        SELECT ri.ingredient_id, c.name, COUNT(DISTINCT r.id)
        FROM recipe_ingredients ri
        JOIN recipes r ON r.id = ri.recipe_id
        JOIN cuisines c ON c.id = r.cuisine_id
        GROUP BY ri.ingredient_id, c.name
    """)
    ingr_cuisines = defaultdict(lambda: defaultdict(int))
    for ingr_id, cuisine_raw, cnt in cur.fetchall():
        cuisine = CUISINE_NORMALIZE.get(cuisine_raw, cuisine_raw)
        ingr_cuisines[ingr_id][cuisine] += cnt

    conn.close()

    print(f"FlavorNet: {len(fn_ingredients)} ingredients, {len(fn_cuisines)} cuisines")
    return fn_ingredients, fn_cuisines, similarities, cuisine_freq, ingr_cuisines


# ─────────────────────────────────────────────
# 3. Match ingredients between datasets
# ─────────────────────────────────────────────

def normalize_name(name):
    """Normalize ingredient name for matching."""
    name = name.lower().strip()
    name = name.replace("_", " ")
    name = re.sub(r"\s+", " ", name)
    return name


# Manual synonym map for known mismatches
SYNONYMS = {
    "capsicum": "bell pepper",
    "cilantro": "coriander",
    "coriander leaves": "coriander",
    "aubergine": "eggplant",
    "courgette": "zucchini",
    "groundnut": "peanut",
    "maize": "corn",
    "sweetcorn": "corn",
    "pawpaw": "papaya",
    "chinese parsley": "coriander",
    "rocket": "arugula",
    "spring onion": "green onion",
    "scallion": "green onion",
}


def match_ingredients(fdb_ingredients, fn_ingredients):
    """Match FlavorDB ingredients to FlavorNet ingredients."""
    # Build normalized name -> FlavorNet ID lookup
    fn_lookup = {}
    for fn_id, fn_name in fn_ingredients.items():
        norm = normalize_name(fn_name)
        fn_lookup[norm] = fn_id

    fn_names = list(fn_lookup.keys())

    matches = {}  # fdb_name -> fn_id
    exact = 0
    fuzzy_count = 0
    unmatched_fdb = []

    for fdb_ingr in fdb_ingredients:
        fdb_name = fdb_ingr["name"]
        norm_fdb = normalize_name(fdb_name)

        # Check synonyms first
        syn_name = SYNONYMS.get(norm_fdb, norm_fdb)

        # Try exact match
        if syn_name in fn_lookup:
            matches[fdb_name] = fn_lookup[syn_name]
            exact += 1
            continue

        # Try fuzzy match
        result = process.extractOne(syn_name, fn_names, scorer=fuzz.ratio, score_cutoff=85)
        if result:
            match_name, score, _ = result
            matches[fdb_name] = fn_lookup[match_name]
            fuzzy_count += 1
            continue

        # Try token sort ratio (handles word order differences)
        result = process.extractOne(syn_name, fn_names, scorer=fuzz.token_sort_ratio, score_cutoff=85)
        if result:
            match_name, score, _ = result
            matches[fdb_name] = fn_lookup[match_name]
            fuzzy_count += 1
            continue

        unmatched_fdb.append(fdb_name)

    print(f"\nMatch report:")
    print(f"  Exact matches: {exact}")
    print(f"  Fuzzy matches: {fuzzy_count}")
    print(f"  Unmatched FlavorDB ingredients: {len(unmatched_fdb)}")
    print(f"  Match rate: {(exact + fuzzy_count) / len(fdb_ingredients) * 100:.1f}%")

    if unmatched_fdb:
        print(f"  Sample unmatched: {unmatched_fdb[:20]}")

    return matches


# ─────────────────────────────────────────────
# 4. Build merged JSON files
# ─────────────────────────────────────────────

def build_merged_data(fdb_ingredients, fdb_molecules, fn_ingredients, fn_cuisines,
                      similarities, cuisine_freq, ingr_cuisines, matches):
    """Build the three merged JSON structures."""

    # --- ingredients.json ---
    ingredients_out = []
    id_counter = 0

    # Map fdb ingredient name -> output ID
    name_to_id = {}

    for fdb_ingr in fdb_ingredients:
        name = fdb_ingr["name"]
        ingr_id = f"ingr_{id_counter}"
        id_counter += 1
        name_to_id[name] = ingr_id

        # Get cuisines from FlavorNet if matched
        cuisines = []
        fn_id = matches.get(name)
        if fn_id and fn_id in ingr_cuisines:
            # Top cuisines by recipe count (threshold: at least 3 recipes)
            cuisine_counts = ingr_cuisines[fn_id]
            cuisines = sorted(
                [c for c, cnt in cuisine_counts.items() if cnt >= 3],
                key=lambda c: cuisine_counts[c],
                reverse=True
            )

        ingredients_out.append({
            "id": ingr_id,
            "name": name,
            "category": fdb_ingr["category"],
            "compoundIds": fdb_ingr["compoundIds"],
            "cuisines": cuisines,
        })

    print(f"\nMerged ingredients: {len(ingredients_out)}")

    # --- compounds.json ---
    # Use FlavorDB molecules directly, only include ones referenced by ingredients
    referenced_compounds = set()
    for ingr in ingredients_out:
        referenced_compounds.update(ingr["compoundIds"])

    compounds_out = []
    for cid in sorted(referenced_compounds):
        if cid in fdb_molecules:
            mol = fdb_molecules[cid]
            compounds_out.append({
                "id": mol["id"],
                "name": mol["name"],
                "flavorProfile": mol["flavorProfile"],
            })
        else:
            # Compound ID referenced but not in molecules.csv
            compounds_out.append({
                "id": cid,
                "name": f"Compound_{cid}",
                "flavorProfile": [],
            })

    print(f"Merged compounds: {len(compounds_out)}")

    # --- pairings.json ---
    # Build pairings from ingredients that share compounds (using FlavorDB compound overlap)
    # Also incorporate FlavorNet cuisine frequency data

    # Build compound sets per ingredient for Jaccard computation
    ingr_compound_sets = {}
    for ingr in ingredients_out:
        ingr_compound_sets[ingr["id"]] = set(ingr["compoundIds"])

    # Build reverse lookup: fdb_name -> output_id
    # And fn_id -> output_id
    fn_id_to_output_id = {}
    for fdb_name, fn_id in matches.items():
        if fdb_name in name_to_id:
            fn_id_to_output_id[fn_id] = name_to_id[fdb_name]

    # Compute pairings for all ingredient pairs that share at least 1 compound
    pairings_out = []
    ingr_list = ingredients_out
    print(f"Computing pairings for {len(ingr_list)} ingredients...")

    for i in range(len(ingr_list)):
        set_a = ingr_compound_sets[ingr_list[i]["id"]]
        if not set_a:
            continue
        for j in range(i + 1, len(ingr_list)):
            set_b = ingr_compound_sets[ingr_list[j]["id"]]
            if not set_b:
                continue

            shared = set_a & set_b
            if not shared:
                continue

            union = set_a | set_b
            jaccard = len(shared) / len(union) if union else 0

            # Keep pairs with at least 3 shared compounds
            if len(shared) < 3:
                continue

            # Get cuisine frequency from FlavorNet if both ingredients matched
            cuisine_frequency = {}
            fn_id_a = matches.get(ingr_list[i]["name"])
            fn_id_b = matches.get(ingr_list[j]["name"])
            if fn_id_a is not None and fn_id_b is not None:
                pair_key = (min(fn_id_a, fn_id_b), max(fn_id_a, fn_id_b))
                if pair_key in cuisine_freq:
                    cuisine_frequency = dict(cuisine_freq[pair_key])

            pairings_out.append({
                "ingredientA": ingr_list[i]["id"],
                "ingredientB": ingr_list[j]["id"],
                "sharedCompounds": sorted(shared),
                "overlapScore": round(jaccard, 4),
                "cuisineFrequency": cuisine_frequency,
            })

    # Sort by overlap score descending
    pairings_out.sort(key=lambda p: p["overlapScore"], reverse=True)
    print(f"Merged pairings: {len(pairings_out)} (min 1 shared compound)")

    # Score distribution
    scores = [p["overlapScore"] for p in pairings_out]
    if scores:
        import numpy as np
        arr = np.array(scores)
        print(f"  Score distribution: min={arr.min():.4f}, max={arr.max():.4f}, "
              f"mean={arr.mean():.4f}, median={np.median(arr):.4f}")
        print(f"  Pairings with cuisine data: {sum(1 for p in pairings_out if p['cuisineFrequency'])}")

    return ingredients_out, compounds_out, pairings_out


# ─────────────────────────────────────────────
# 5. Main
# ─────────────────────────────────────────────

def main():
    print("=" * 60)
    print("FlavorGraph Data Merge Pipeline")
    print("=" * 60)

    # Load datasets
    print("\n--- Loading FlavorDB ---")
    fdb_ingredients, fdb_molecules = load_flavordb()

    print("\n--- Loading FlavorNet ---")
    fn_ingredients, fn_cuisines, similarities, cuisine_freq, ingr_cuisines = load_flavornet()

    # Match ingredients
    print("\n--- Matching Ingredients ---")
    matches = match_ingredients(fdb_ingredients, fn_ingredients)

    # Build merged data
    print("\n--- Building Merged Data ---")
    ingredients, compounds, pairings = build_merged_data(
        fdb_ingredients, fdb_molecules, fn_ingredients, fn_cuisines,
        similarities, cuisine_freq, ingr_cuisines, matches
    )

    # Save JSON files
    print("\n--- Saving JSON Files ---")
    with open(OUTPUT / "ingredients.json", "w") as f:
        json.dump(ingredients, f, indent=2)
    print(f"  Saved {OUTPUT / 'ingredients.json'}")

    with open(OUTPUT / "compounds.json", "w") as f:
        json.dump(compounds, f, indent=2)
    print(f"  Saved {OUTPUT / 'compounds.json'}")

    with open(OUTPUT / "pairings.json", "w") as f:
        json.dump(pairings, f, indent=2)
    print(f"  Saved {OUTPUT / 'pairings.json'}")

    # Spot-check: lemon
    print("\n--- Spot Check: Lemon ---")
    lemon = next((i for i in ingredients if i["name"].lower() == "lemon"), None)
    if lemon:
        print(f"  ID: {lemon['id']}")
        print(f"  Category: {lemon['category']}")
        print(f"  Compounds: {len(lemon['compoundIds'])}")
        print(f"  Cuisines: {lemon['cuisines'][:10]}")
        lemon_pairs = [p for p in pairings if p["ingredientA"] == lemon["id"] or p["ingredientB"] == lemon["id"]]
        lemon_pairs.sort(key=lambda p: p["overlapScore"], reverse=True)
        print(f"  Pairings: {len(lemon_pairs)}")
        if lemon_pairs:
            # Show top 5
            id_to_name = {i["id"]: i["name"] for i in ingredients}
            for p in lemon_pairs[:5]:
                other = p["ingredientB"] if p["ingredientA"] == lemon["id"] else p["ingredientA"]
                print(f"    {id_to_name[other]}: overlap={p['overlapScore']}, "
                      f"shared={len(p['sharedCompounds'])}, cuisines={list(p['cuisineFrequency'].keys())[:5]}")

    print("\n" + "=" * 60)
    print("DONE! Files saved to data/processed/")
    print("=" * 60)


if __name__ == "__main__":
    main()
