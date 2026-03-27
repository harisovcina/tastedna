#!/usr/bin/env python3
"""
TasteDNA Data Merge Pipeline (v2 — Unified Compound IDs)
=========================================================
Builds the core database from multiple sources, all using PubChem CIDs
as the canonical compound identifier.

Sources:
  1. FlavorDB (936 ingredients, PubChem CIDs) — the foundation
  2. FlavorNet (cuisine data, pairing similarity) — enrichment
  3. FooDB (25 ingredients via compound registry) — additional ingredients
  4. Hand-curated (6 ingredients, PubChem CIDs) — exotic ingredients
  5. Composed (34 ingredients from component unions) — preparations & blends

Outputs:
  - processed/ingredients.json
  - processed/compounds.json
  - processed/pairings.json

Prerequisites:
  Run build_compound_registry.py first to create:
  - processed/compound-registry.json
  - processed/foodb_to_pubchem.json

Usage:
  python build_compound_registry.py   # once (cached)
  python merge.py                     # builds everything
"""

from __future__ import annotations

import csv
import json
import math
import re
import sqlite3
from collections import Counter, defaultdict
from pathlib import Path

from rapidfuzz import fuzz, process

# ── Paths ──

BASE = Path(__file__).parent
RAW = BASE / "raw"
FLAVORDB_DIR = RAW / "flavordb"
FLAVORNET_DIR = RAW / "flavornet"
FOODB_DIR = RAW / "foodb" / "foodb_2020_04_07_json"
OUTPUT = BASE / "processed"
OUTPUT.mkdir(exist_ok=True)

REGISTRY_PATH = OUTPUT / "compound-registry.json"
FOODB_MAP_PATH = OUTPUT / "foodb_to_pubchem.json"


# ══════════════════════════════════════════════════════════
# INGREDIENT DEFINITIONS (all additional sources)
# ══════════════════════════════════════════════════════════

# FooDB targets: (name, category, [foodb_food_ids])
FOODB_TARGETS = [
    ("bay leaf", "herb", [164]),
    ("cayenne", "spice", [436, 40]),  # C. frutescens + generic Pepper
    ("egg", "dairy", [194]),
    ("watermelon", "fruit", [600]),
    ("green onion", "vegetable", [597]),
    ("red onion", "vegetable", [529]),
    ("green bell pepper", "vegetable", [474]),
    ("blackcurrant", "berry", [40]),
    ("passion fruit", "fruit", [369]),
    ("green bean", "legume", [473]),
    ("oat", "cereal", [527]),
    ("curry powder", "spice", [854]),
    ("soy sauce", "plant derivative", [855]),
    ("grape wine", "beverage alcoholic", [920]),
    ("celeriac", "vegetable", [426]),
    ("asian pear", "fruit", [453]),
    ("sweet cherry", "fruit", [387]),
    ("sage", "herb", [256]),
    ("marjoram", "herb", [252]),
    ("white cabbage", "vegetable", [494]),
    ("napa cabbage", "vegetable", [576]),
    ("sweet potato", "vegetable tuber", [514]),
    ("pomegranate", "fruit", [372]),
    ("kiwi", "fruit", [4]),
    ("paprika", "spice", [436, 40]),  # same pepper species as cayenne
    ("tuna", "fish", [308, 486]),
    ("mussel", "seafood", [307]),
    ("mozzarella", "dairy", [965]),
    ("cheddar", "dairy", [967]),
    ("feta cheese", "dairy", [988]),
    ("parmesan", "dairy", [968]),
    ("cantaloupe", "fruit", [1016]),
    ("cashew", "nut", [11]),
    ("black walnut", "nut", [428]),
]

# Hand-curated: PubChem CIDs from academic literature
HAND_CURATED = [
    {
        "name": "galangal", "category": "spice",
        "compounds": {
            "7136": ["sweet", "balsam", "cinnamon"],
            "2758": ["eucalyptus", "camphor", "minty"],
            "7793": ["herbaceous", "woody", "warm"],
            "31253": ["woody", "herbal"],
            "7463": ["balsam", "woody", "camphor"],
            "6549": ["citrus", "herbal", "woody"],
            "440917": ["citrus", "balsam", "herbal"],
            "7644": ["peppery", "terpene", "woody"],
            "7461": ["floral", "citrus", "sweet"],
            "8815": ["green", "floral", "sweet"],
            "637563": ["spicy", "clove", "warm"],
            "7466": ["sweet", "herbal", "camphor"],
        },
    },
    {
        "name": "tonka bean", "category": "spice",
        "compounds": {
            "323": ["sweet", "vanilla", "hay", "almond"],
            "1183": ["sweet", "vanilla", "creamy"],
            "8468": ["sweet", "almond", "cherry"],
            "7150": ["sweet", "floral", "balsam"],
            "637563": ["spicy", "clove", "warm"],
            "7461": ["floral", "citrus", "sweet"],
            "31211": ["woody", "sweet", "cedar"],
        },
    },
    {
        "name": "yuzu", "category": "fruit citrus",
        "compounds": {
            "22311": ["citrus", "orange", "fresh"],
            "7462": ["citrus", "terpene", "sweet"],
            "7461": ["floral", "citrus", "sweet"],
            "7644": ["balsam", "herbal", "citrus"],
            "6549": ["citrus", "herbal", "woody"],
            "440917": ["citrus", "green", "woody"],
            "7463": ["citrus", "woody", "green"],
            "28930": ["citrus", "woody"],
            "5281553": ["citrus", "woody", "sweet"],
            "8842": ["green", "citrus", "waxy"],
            "31289": ["citrus", "fruity", "green"],
        },
    },
    {
        "name": "habanero", "category": "spice",
        "compounds": {
            "1548943": ["pungent", "hot", "spicy"],
            "22311": ["citrus", "orange", "fresh"],
            "6616": ["green", "pungent", "pepper"],
            "31289": ["citrus", "fruity", "green"],
            "8842": ["green", "citrus", "waxy"],
            "7644": ["balsam", "herbal", "citrus"],
            "7461": ["floral", "citrus", "sweet"],
            "6549": ["citrus", "herbal", "woody"],
            "7463": ["citrus", "green", "woody"],
        },
    },
    {
        "name": "chipotle", "category": "spice",
        "compounds": {
            "1548943": ["pungent", "hot", "spicy"],
            "460": ["smoky", "medicinal", "woody"],
            "7414": ["smoky", "phenolic", "medicinal"],
            "7153": ["smoky", "clove", "spicy"],
            "7461": ["floral", "citrus", "sweet"],
            "22311": ["citrus", "orange", "fresh"],
            "637563": ["spicy", "clove", "warm"],
            "7466": ["sweet", "herbal", "camphor"],
        },
    },
    {
        "name": "sumac", "category": "spice",
        "compounds": {
            "6549": ["citrus", "herbal", "woody"],
            "22311": ["citrus", "orange", "fresh"],
            "7644": ["balsam", "herbal", "citrus"],
            "7461": ["floral", "citrus", "sweet"],
            "2758": ["eucalyptus", "camphor", "minty"],
            "440917": ["citrus", "green", "woody"],
            "7793": ["herbaceous", "woody", "warm"],
            "1140": ["sour", "tart", "fruity"],
        },
    },
]

# Composed: (name, category, [component_names], description)
COMPOSITES = [
    ("flour tortilla", "bakery", ["wheat", "olive", "salt"], ""),
    ("corn tortilla", "bakery", ["corn", "salt"], ""),
    ("breadcrumbs", "bakery", ["wheat", "butter", "salt"], ""),
    ("noodles", "cereal", ["wheat", "egg", "salt"], ""),
    ("applesauce", "fruit", ["apple", "sugar", "cinnamon"], ""),
    ("pesto", "herb", ["basil", "garlic", "olive", "parmesan"], ""),
    ("mayonnaise", "additive", ["egg", "olive", "vinegar", "mustard"], ""),
    ("salsa", "vegetable", ["tomato", "onion", "coriander", "lime", "cayenne"], ""),
    ("ketchup", "additive", ["tomato", "vinegar", "sugar", "onion", "clove"], ""),
    ("barbecue sauce", "additive", ["tomato", "vinegar", "sugar", "onion", "garlic", "cayenne", "cumin"], ""),
    ("chimichurri", "herb", ["parsley", "oregano", "garlic", "olive", "vinegar", "cayenne"], ""),
    ("tahini", "nut", ["sesame"], ""),
    ("guacamole", "vegetable", ["avocado", "lime", "onion", "coriander", "cayenne", "tomato"], ""),
    ("hummus", "legume", ["chickpea", "sesame", "garlic", "lemon", "olive"], ""),
    ("mole", "spice", ["cocoa", "cayenne", "cumin", "cinnamon", "clove", "sesame", "onion", "garlic", "tomato"], ""),
    ("garam masala", "spice", ["cumin", "coriander", "cardamom", "cinnamon", "clove", "pepper", "nutmeg"], ""),
    ("za'atar", "spice", ["thyme", "oregano", "sesame", "sumac", "salt"], ""),
    ("italian seasoning", "spice", ["oregano", "basil", "thyme", "rosemary", "sage"], ""),
    ("cajun seasoning", "spice", ["cayenne", "paprika", "garlic", "onion", "oregano", "thyme", "pepper"], ""),
    ("five spice", "spice", ["star anise", "clove", "cinnamon", "fennel", "pepper"], ""),
    ("ras el hanout", "spice", ["cumin", "coriander", "cinnamon", "ginger", "turmeric", "pepper", "clove", "cardamom", "nutmeg"], ""),
    ("herbes de provence", "herb", ["thyme", "rosemary", "oregano", "basil", "sage"], ""),
    ("jerk seasoning", "spice", ["allspice", "thyme", "cayenne", "garlic", "onion", "cinnamon", "nutmeg", "pepper"], ""),
    ("dukkah", "spice", ["hazelnut", "coriander", "cumin", "sesame", "pepper"], ""),
    ("black beans", "legume", ["bean", "pepper"], ""),
    ("ginger ale", "beverage", ["ginger", "sugar", "lemon"], ""),
    ("tapenade", "vegetable", ["olive", "anchovy", "garlic", "lemon"], ""),
    ("teriyaki", "plant derivative", ["soy sauce", "ginger", "garlic", "sugar"], ""),
    ("ponzu", "plant derivative", ["soy sauce", "yuzu", "vinegar"], ""),
    ("harissa", "spice", ["cayenne", "garlic", "cumin", "coriander", "caraway"], ""),
    ("gochujang", "spice", ["cayenne", "rice", "soybean", "salt"], ""),
    ("sriracha", "spice", ["cayenne", "garlic", "vinegar", "sugar"], ""),
    ("tomatillo", "vegetable fruit", ["tomato"], ""),
    ("sauerkraut", "vegetable", ["white cabbage", "salt"], ""),
    ("kimchi", "vegetable", ["napa cabbage", "cayenne", "garlic", "ginger", "green onion"], ""),
    ("raita", "dairy", ["yogurt", "cucumber", "cumin", "coriander", "mint"], ""),
]

# Composition: max compounds per component, total cap
COMPOSE_MAX_PER_COMPONENT = 17
COMPOSE_TOTAL_CAP = 263


# ══════════════════════════════════════════════════════════
# 1. LOAD FLAVORDB
# ══════════════════════════════════════════════════════════

def load_flavordb():
    """Load FlavorDB ingredients and molecules."""
    molecules = {}
    with open(FLAVORDB_DIR / "molecules.csv", "r") as f:
        reader = csv.DictReader(f)
        for row in reader:
            pubchem_id = row["pubchem id"].strip()
            name = row["common name"].strip()
            fp_raw = row["flavor profile"].strip()
            flavor_profile = []
            if fp_raw and fp_raw != "set()":
                flavor_profile = [x.strip().strip("'\"") for x in fp_raw.strip("{}").split(",") if x.strip().strip("'\"")]
            molecules[pubchem_id] = {
                "id": pubchem_id,
                "name": name,
                "flavorProfile": sorted(set(flavor_profile)),
            }

    ingredients = []
    with open(FLAVORDB_DIR / "flavordb.csv", "r") as f:
        reader = csv.DictReader(f)
        for row in reader:
            name = row["alias"].strip()
            category = row["category"].strip()
            mol_raw = row["molecules"].strip("{}")
            compound_ids = [m.strip() for m in mol_raw.split(",") if m.strip()]
            ingredients.append({
                "name": name,
                "category": category,
                "compoundIds": compound_ids,
            })

    print(f"FlavorDB: {len(ingredients)} ingredients, {len(molecules)} compounds")
    return ingredients, molecules


# ══════════════════════════════════════════════════════════
# 2. LOAD FLAVORNET
# ══════════════════════════════════════════════════════════

CUISINE_NORMALIZE = {
    "asian": "Asian", "chinese": "Chinese", "western": "Western",
    "American": "American", "African": "African", "Asian": "Asian",
    "Austria": "Austrian", "Bangladesh": "Bangladeshi", "Belgium": "Belgian",
    "Cajun_Creole": "Cajun/Creole", "Canada": "Canadian", "Caribbean": "Caribbean",
    "Central_SouthAmerican": "Central & South American",
    "China": "Chinese", "Chinese": "Chinese",
    "East-African": "East African", "East_Asian": "East Asian",
    "Eastern-Europe": "Eastern European", "EasternEuropean_Russian": "Eastern European",
    "English_Scottish": "British", "France": "French", "French": "French",
    "German": "German", "Germany": "German", "Greek": "Greek",
    "India": "Indian", "Indian": "Indian", "Indonesia": "Indonesian",
    "Iran": "Iranian", "Irish": "Irish", "Israel": "Israeli",
    "Italian": "Italian", "Italy": "Italian",
    "Japan": "Japanese", "Japanese": "Japanese", "Jewish": "Jewish",
    "Korea": "Korean", "Korean": "Korean", "Lebanon": "Lebanese",
    "Malaysia": "Malaysian", "Mediterranean": "Mediterranean",
    "Mexican": "Mexican", "Mexico": "Mexican", "MiddleEastern": "Middle Eastern",
    "Moroccan": "Moroccan", "Netherlands": "Dutch",
    "North-African": "North African", "Pakistan": "Pakistani",
    "Philippines": "Filipino", "Portugal": "Portuguese",
    "Scandinavia": "Scandinavian", "Scandinavian": "Scandinavian",
    "South-African": "South African", "South-America": "South American",
    "Southern_SoulFood": "Southern/Soul Food", "Southwestern": "Southwestern",
    "Spain": "Spanish", "Spanish_Portuguese": "Iberian", "Switzerland": "Swiss",
    "Thai": "Thai", "Thailand": "Thai", "Turkey": "Turkish",
    "UK-and-Ireland": "British", "Vietnam": "Vietnamese", "Vietnamese": "Vietnamese",
    "West-African": "West African",
}


def load_flavornet():
    """Load FlavorNet ingredient pairings and cuisine data from SQLite."""
    conn = sqlite3.connect(str(FLAVORNET_DIR / "flavornet.db"))
    cur = conn.cursor()

    cur.execute("SELECT id, name FROM ingredients")
    fn_ingredients = {row[0]: row[1] for row in cur.fetchall()}

    cur.execute("SELECT id, name FROM cuisines")
    fn_cuisines = {row[0]: CUISINE_NORMALIZE.get(row[1], row[1]) for row in cur.fetchall()}

    cur.execute("SELECT ingr_zero, ingr_one, shared_fcs FROM ingredient_similarities")
    similarities = cur.fetchall()

    cuisine_freq = defaultdict(lambda: defaultdict(int))
    cur.execute("SELECT ingr_zero, ingr_one, cuisine, count FROM ingr_sims_in_cuisines")
    for iz, io, cid, count in cur.fetchall():
        pair = (min(iz, io), max(iz, io))
        cuisine_freq[pair][fn_cuisines.get(cid, f"cuisine_{cid}")] += count

    ingr_cuisines = defaultdict(lambda: defaultdict(int))
    cur.execute("""
        SELECT ri.ingredient_id, c.name, COUNT(DISTINCT r.id)
        FROM recipe_ingredients ri
        JOIN recipes r ON r.id = ri.recipe_id
        JOIN cuisines c ON c.id = r.cuisine_id
        GROUP BY ri.ingredient_id, c.name
    """)
    for ingr_id, cuisine_raw, cnt in cur.fetchall():
        ingr_cuisines[ingr_id][CUISINE_NORMALIZE.get(cuisine_raw, cuisine_raw)] += cnt

    conn.close()
    print(f"FlavorNet: {len(fn_ingredients)} ingredients, {len(fn_cuisines)} cuisines")
    return fn_ingredients, fn_cuisines, similarities, cuisine_freq, ingr_cuisines


# ══════════════════════════════════════════════════════════
# 3. MATCH FLAVORDB <-> FLAVORNET
# ══════════════════════════════════════════════════════════

SYNONYMS = {
    "capsicum": "bell pepper", "cilantro": "coriander",
    "coriander leaves": "coriander", "aubergine": "eggplant",
    "courgette": "zucchini", "groundnut": "peanut",
    "maize": "corn", "sweetcorn": "corn",
    "pawpaw": "papaya", "chinese parsley": "coriander",
    "rocket": "arugula", "spring onion": "green onion",
    "scallion": "green onion",
}


def normalize_name(name: str) -> str:
    name = name.lower().strip().replace("_", " ")
    return re.sub(r"\s+", " ", name)


def match_ingredients(fdb_ingredients, fn_ingredients):
    """Match FlavorDB ingredients to FlavorNet ingredients."""
    fn_lookup = {}
    for fn_id, fn_name in fn_ingredients.items():
        fn_lookup[normalize_name(fn_name)] = fn_id
    fn_names = list(fn_lookup.keys())

    matches = {}
    exact = fuzzy_count = 0

    for fdb_ingr in fdb_ingredients:
        fdb_name = fdb_ingr["name"]
        syn_name = SYNONYMS.get(normalize_name(fdb_name), normalize_name(fdb_name))

        if syn_name in fn_lookup:
            matches[fdb_name] = fn_lookup[syn_name]
            exact += 1
            continue

        result = process.extractOne(syn_name, fn_names, scorer=fuzz.ratio, score_cutoff=85)
        if result:
            matches[fdb_name] = fn_lookup[result[0]]
            fuzzy_count += 1
            continue

        result = process.extractOne(syn_name, fn_names, scorer=fuzz.token_sort_ratio, score_cutoff=85)
        if result:
            matches[fdb_name] = fn_lookup[result[0]]
            fuzzy_count += 1

    print(f"  Exact: {exact}, Fuzzy: {fuzzy_count}, "
          f"Rate: {(exact + fuzzy_count) / len(fdb_ingredients) * 100:.1f}%")
    return matches


# ══════════════════════════════════════════════════════════
# 4. LOAD FOODB INGREDIENTS (via unified registry)
# ══════════════════════════════════════════════════════════

def load_foodb_ingredients(registry, foodb_to_pubchem):
    """Load FooDB ingredients with compound IDs mapped to PubChem CIDs."""
    # Collect all target FooDB food IDs
    all_food_ids = set()
    for _, _, fids in FOODB_TARGETS:
        all_food_ids.update(fids)

    # Stream Content.json to get food -> compound mappings
    print(f"  Scanning Content.json for {len(all_food_ids)} food IDs...")
    food_compounds = defaultdict(set)
    count = 0
    with open(FOODB_DIR / "Content.json") as f:
        for line in f:
            count += 1
            if count % 2_000_000 == 0:
                print(f"    {count:,} lines...")
            entry = json.loads(line.strip())
            if entry.get("source_type") != "Compound":
                continue
            fid = entry.get("food_id")
            if fid not in all_food_ids:
                continue
            foodb_cid = entry.get("source_id")
            if foodb_cid is None:
                continue
            # Map to PubChem CID
            pubchem_cid = foodb_to_pubchem.get(str(foodb_cid))
            if pubchem_cid and pubchem_cid in registry:
                food_compounds[fid].add(pubchem_cid)

    # Build ingredient entries
    ingredients = []
    for name, category, foodb_fids in FOODB_TARGETS:
        compound_ids = set()
        for fid in foodb_fids:
            compound_ids.update(food_compounds.get(fid, set()))

        # Only keep compounds with flavor data
        flavor_compounds = [c for c in compound_ids if registry.get(c, {}).get("flavorProfile")]

        if not flavor_compounds:
            print(f"    SKIP {name} (no flavor compounds)")
            continue

        ingredients.append({
            "name": name,
            "category": category,
            "compoundIds": sorted(flavor_compounds),
            "source": "foodb",
        })
        print(f"    + {name:25s} {len(flavor_compounds):>4d} compounds")

    return ingredients


# ══════════════════════════════════════════════════════════
# 5. LOAD HAND-CURATED INGREDIENTS
# ══════════════════════════════════════════════════════════

def load_hand_curated(registry):
    """Load hand-curated ingredients with verified PubChem CIDs."""
    ingredients = []
    for entry in HAND_CURATED:
        compound_ids = []
        for cid, flavors in entry["compounds"].items():
            compound_ids.append(cid)
            # Ensure compound exists in registry
            if cid not in registry:
                registry[cid] = {
                    "name": f"PubChem_{cid}",
                    "flavorProfile": flavors,
                    "sources": ["hand_curated"],
                }
            else:
                # Merge flavor data
                existing_fp = set(registry[cid].get("flavorProfile", []))
                registry[cid]["flavorProfile"] = sorted(existing_fp | set(flavors))
                if "hand_curated" not in registry[cid].get("sources", []):
                    registry[cid].setdefault("sources", []).append("hand_curated")

        ingredients.append({
            "name": entry["name"],
            "category": entry["category"],
            "compoundIds": compound_ids,
            "source": "hand_curated",
        })
        print(f"    + {entry['name']:25s} {len(compound_ids):>4d} compounds")

    return ingredients


# ══════════════════════════════════════════════════════════
# 6. BUILD COMPOSED INGREDIENTS
# ══════════════════════════════════════════════════════════

def build_composed(all_ingredients, registry):
    """Build composed ingredients from component unions with TF-IDF selection."""
    # Build name -> ingredient lookup
    by_name = {}
    for ing in all_ingredients:
        by_name[ing["name"].lower()] = ing

    # Global compound frequency for TF-IDF
    compound_freq = Counter()
    for ing in all_ingredients:
        for cid in ing.get("compoundIds", []):
            compound_freq[cid] += 1

    ingredients = []
    for name, category, components, desc in COMPOSITES:
        if name.lower() in by_name:
            # Already exists (e.g. from FlavorDB)
            continue

        # Collect distinctive compounds from each component
        selected = set()
        for comp_name in components:
            comp = by_name.get(comp_name.lower())
            if not comp:
                continue
            cids = comp.get("compoundIds", [])
            if not cids:
                continue
            # Rank by distinctiveness (inverse frequency)
            ranked = sorted(cids, key=lambda c: compound_freq.get(c, len(all_ingredients)))
            k = min(max(4, round(math.sqrt(len(cids)))), COMPOSE_MAX_PER_COMPONENT)
            selected.update(ranked[:k])

        # Cap total
        if len(selected) > COMPOSE_TOTAL_CAP:
            selected = set(sorted(selected, key=lambda c: compound_freq.get(c, len(all_ingredients)))[:COMPOSE_TOTAL_CAP])

        if not selected:
            continue

        ingredients.append({
            "name": name,
            "category": category,
            "compoundIds": sorted(selected),
            "source": "composed",
        })
        print(f"    + {name:25s} {len(selected):>4d} compounds ({len(components)} components)")

    return ingredients


# ══════════════════════════════════════════════════════════
# 7. COMPUTE PAIRINGS
# ══════════════════════════════════════════════════════════

def compute_pairings(ingredients, matches, cuisine_freq, min_shared=1, min_jaccard=0.03):
    """Compute Jaccard pairings for all ingredient pairs."""
    compound_sets = {i["id"]: set(i["compoundIds"]) for i in ingredients}

    # Build fn_id -> output_id mapping for cuisine data
    fn_to_output = {}
    for fdb_name, fn_id in matches.items():
        for ing in ingredients:
            if ing["name"] == fdb_name:
                fn_to_output[fn_id] = ing["id"]
                break

    pairings = []
    n = len(ingredients)
    for i in range(n):
        set_a = compound_sets[ingredients[i]["id"]]
        if not set_a:
            continue
        for j in range(i + 1, n):
            set_b = compound_sets[ingredients[j]["id"]]
            if not set_b:
                continue
            shared = set_a & set_b
            if len(shared) < min_shared:
                continue
            jaccard = len(shared) / len(set_a | set_b)
            if jaccard < min_jaccard:
                continue

            # Get cuisine frequency
            cuisine_frequency = {}
            fn_a = matches.get(ingredients[i]["name"])
            fn_b = matches.get(ingredients[j]["name"])
            if fn_a is not None and fn_b is not None:
                pair_key = (min(fn_a, fn_b), max(fn_a, fn_b))
                if pair_key in cuisine_freq:
                    cuisine_frequency = dict(cuisine_freq[pair_key])

            pairings.append({
                "ingredientA": ingredients[i]["id"],
                "ingredientB": ingredients[j]["id"],
                "sharedCompounds": sorted(shared),
                "overlapScore": round(jaccard, 4),
                "cuisineFrequency": cuisine_frequency,
                "source": "compound",
            })

    pairings.sort(key=lambda p: -p["overlapScore"])
    return pairings


# ══════════════════════════════════════════════════════════
# 8. MAIN
# ══════════════════════════════════════════════════════════

def main():
    print("=" * 60)
    print("TasteDNA Merge Pipeline v2 (Unified Compound IDs)")
    print("=" * 60)

    # Load compound registry
    if not REGISTRY_PATH.exists():
        print("ERROR: Run build_compound_registry.py first!")
        return
    with open(REGISTRY_PATH) as f:
        registry = json.load(f)
    with open(FOODB_MAP_PATH) as f:
        foodb_to_pubchem = json.load(f)
    print(f"Registry: {len(registry)} compounds, {len(foodb_to_pubchem)} FooDB mappings")

    # ── Load FlavorDB ──
    print("\n--- FlavorDB ---")
    fdb_ingredients, fdb_molecules = load_flavordb()

    # ── Load FlavorNet ──
    print("\n--- FlavorNet ---")
    fn_ingredients, fn_cuisines, similarities, cuisine_freq, ingr_cuisines = load_flavornet()

    # ── Match FlavorDB <-> FlavorNet ──
    print("\n--- Matching ---")
    matches = match_ingredients(fdb_ingredients, fn_ingredients)

    # ── Load FooDB ingredients ──
    print("\n--- FooDB Ingredients ---")
    foodb_ingredients = load_foodb_ingredients(registry, foodb_to_pubchem)

    # ── Load hand-curated ──
    print("\n--- Hand-Curated Ingredients ---")
    hand_curated = load_hand_curated(registry)

    # ── Build base ingredients list ──
    print("\n--- Building Ingredient List ---")
    all_ingredients = []
    existing_names = set()
    id_counter = 0

    # FlavorDB first (the foundation)
    for fdb_ingr in fdb_ingredients:
        name = fdb_ingr["name"]
        ingr_id = f"ingr_{id_counter}"
        id_counter += 1

        cuisines = []
        fn_id = matches.get(name)
        if fn_id and fn_id in ingr_cuisines:
            cuisine_counts = ingr_cuisines[fn_id]
            cuisines = sorted(
                [c for c, cnt in cuisine_counts.items() if cnt >= 3],
                key=lambda c: cuisine_counts[c], reverse=True
            )

        all_ingredients.append({
            "id": ingr_id,
            "name": name,
            "category": fdb_ingr["category"],
            "compoundIds": fdb_ingr["compoundIds"],
            "cuisines": cuisines,
        })
        existing_names.add(name.lower())

    # FooDB additions
    for ing in foodb_ingredients:
        if ing["name"].lower() in existing_names:
            continue
        ingr_id = f"ingr_{id_counter}"
        id_counter += 1
        all_ingredients.append({
            "id": ingr_id,
            "name": ing["name"],
            "category": ing["category"],
            "compoundIds": ing["compoundIds"],
            "cuisines": [],
        })
        existing_names.add(ing["name"].lower())

    # Hand-curated additions
    for ing in hand_curated:
        if ing["name"].lower() in existing_names:
            continue
        ingr_id = f"ingr_{id_counter}"
        id_counter += 1
        all_ingredients.append({
            "id": ingr_id,
            "name": ing["name"],
            "category": ing["category"],
            "compoundIds": ing["compoundIds"],
            "cuisines": [],
        })
        existing_names.add(ing["name"].lower())

    print(f"  Base ingredients: {len(all_ingredients)} ({len(fdb_ingredients)} FlavorDB + "
          f"{sum(1 for i in foodb_ingredients if i['name'].lower() not in {f['name'].lower() for f in fdb_ingredients})} FooDB + "
          f"{len(hand_curated)} hand-curated)")

    # ── Build composed ingredients ──
    print("\n--- Composed Ingredients ---")
    # Need a name lookup that includes all ingredients so far
    by_name_temp = {i["name"].lower(): i for i in all_ingredients}
    composed = build_composed(all_ingredients, registry)

    for ing in composed:
        if ing["name"].lower() in existing_names:
            continue
        ingr_id = f"ingr_{id_counter}"
        id_counter += 1
        all_ingredients.append({
            "id": ingr_id,
            "name": ing["name"],
            "category": ing["category"],
            "compoundIds": ing["compoundIds"],
            "cuisines": [],
        })
        existing_names.add(ing["name"].lower())

    print(f"\n  Total ingredients: {len(all_ingredients)}")

    # ── Build compounds.json ──
    print("\n--- Building Compounds ---")
    referenced = set()
    for ing in all_ingredients:
        referenced.update(ing["compoundIds"])

    compounds_out = []
    for cid in sorted(referenced):
        if cid in registry:
            r = registry[cid]
            compounds_out.append({
                "id": cid,
                "name": r["name"],
                "flavorProfile": r.get("flavorProfile", []),
            })
        elif cid in fdb_molecules:
            m = fdb_molecules[cid]
            compounds_out.append({
                "id": m["id"],
                "name": m["name"],
                "flavorProfile": m["flavorProfile"],
            })
        else:
            compounds_out.append({
                "id": cid,
                "name": f"Compound_{cid}",
                "flavorProfile": [],
            })

    print(f"  Compounds: {len(compounds_out)}")

    # Verify no foodb_ prefixed IDs
    foodb_ids = [c["id"] for c in compounds_out if c["id"].startswith("foodb_")]
    if foodb_ids:
        print(f"  WARNING: {len(foodb_ids)} foodb_ prefixed IDs remain!")
    else:
        print("  All compound IDs are PubChem CIDs!")

    # ── Compute pairings ──
    print("\n--- Computing Pairings ---")
    pairings = compute_pairings(all_ingredients, matches, cuisine_freq)
    print(f"  Pairings: {len(pairings):,}")

    # ── Save ──
    print("\n--- Saving ---")
    with open(OUTPUT / "ingredients.json", "w") as f:
        json.dump(all_ingredients, f, indent=2)

    with open(OUTPUT / "compounds.json", "w") as f:
        json.dump(compounds_out, f, indent=2)

    with open(OUTPUT / "pairings.json", "w") as f:
        json.dump(pairings, f)

    # Also save frontend versions
    with open(OUTPUT / "pairings-frontend.json", "w") as f:
        json.dump(pairings, f)
    with open(OUTPUT / "pairings-frontend-base.json", "w") as f:
        json.dump(pairings, f)

    # Pairing index (lightweight)
    pair_index = [{"a": p["ingredientA"], "b": p["ingredientB"],
                   "s": p["overlapScore"], "n": len(p["sharedCompounds"])}
                  for p in pairings]
    with open(OUTPUT / "pairing-index.json", "w") as f:
        json.dump(pair_index, f)

    # ── Spot checks ──
    print("\n--- Spot Checks ---")
    by_name = {i["name"].lower(): i for i in all_ingredients}

    checks = [
        ("chipotle", "mole"),
        ("chipotle", "cayenne"),
        ("habanero", "cayenne"),
        ("galangal", "ginger"),
        ("mole", "chicken"),
        ("mole", "beef"),
        ("kimchi", "garlic"),
        ("pesto", "basil"),
    ]
    for name_a, name_b in checks:
        a = by_name.get(name_a)
        b = by_name.get(name_b)
        if a and b:
            shared = set(a["compoundIds"]) & set(b["compoundIds"])
            jaccard = len(shared) / len(set(a["compoundIds"]) | set(b["compoundIds"])) if shared else 0
            print(f"  {name_a:15s} <-> {name_b:15s}: {len(shared):>3d} shared ({jaccard:.0%})")
        else:
            missing = name_a if not a else name_b
            print(f"  {name_a:15s} <-> {name_b:15s}: MISSING ({missing})")

    print(f"\n{'=' * 60}")
    print(f"DONE! {len(all_ingredients)} ingredients, {len(compounds_out)} compounds, {len(pairings):,} pairings")
    print(f"{'=' * 60}")


if __name__ == "__main__":
    main()
