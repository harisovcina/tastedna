#!/usr/bin/env python3
"""
TasteDNA Ingredient Enrichment Pipeline
========================================
Enriches the base ingredients.json with:
  - Scientific names & synonyms (from FlavorDB CSV)
  - Entity IDs (for images)
  - Dietary flags (vegan, vegetarian, gluten-free, etc.)
  - Allergen tags
  - Halal & Kosher classification
  - Top flavor profile (from compound data)
  - Top pairings & substitutes (from pairing data)
  - Seasonality (for fruits/vegetables)
  - Descriptions (generated from metadata)
  - Nutrition (from FooDB if available, else null)
"""

from __future__ import annotations

import json
import csv
import re
import ast
import os
import shutil
from collections import defaultdict
from pathlib import Path
from typing import Optional, List

# ── Paths ────────────────────────────────────────────────────────

BASE = Path(__file__).parent
RAW_FLAVORDB = BASE / "raw" / "flavordb" / "flavordb.csv"
PROCESSED = BASE / "processed"
INGREDIENTS_IN = PROCESSED / "ingredients.json"
COMPOUNDS_IN = PROCESSED / "compounds.json"
PAIRINGS_IN = PROCESSED / "pairings-frontend.json"
ENRICHED_OUT = PROCESSED / "ingredients.json"
APP_DATA = BASE.parent / "app" / "public" / "data"

# ── Load base data ───────────────────────────────────────────────

print("Loading base data...")
with open(INGREDIENTS_IN) as f:
    ingredients = json.load(f)
with open(COMPOUNDS_IN) as f:
    compounds_list = json.load(f)
print(f"  {len(ingredients)} ingredients, {len(compounds_list)} compounds")

compound_map = {c["id"]: c for c in compounds_list}

print("Loading pairings...")
with open(PAIRINGS_IN) as f:
    pairings = json.load(f)
print(f"  {len(pairings)} pairings")

# ── Load FlavorDB metadata (scientific names, synonyms, entity IDs) ──

print("Loading FlavorDB metadata...")
flavordb_meta = {}
with open(RAW_FLAVORDB) as f:
    reader = csv.DictReader(f)
    for row in reader:
        name = row["alias"].strip().lower()
        synonyms_raw = row.get("synonyms", "")
        # Parse the Python set literal: {'bread', 'white bread'}
        try:
            syns = list(ast.literal_eval(synonyms_raw)) if synonyms_raw else []
        except:
            syns = []
        flavordb_meta[name] = {
            "entityId": int(row["entity id"]),
            "scientificName": row.get("scientific name", "").strip() or None,
            "synonyms": [s for s in syns if s.lower() != name],
        }
print(f"  {len(flavordb_meta)} entries")

# ── Dietary / Allergen / Halal / Kosher classification ───────────

DAIRY_CATS = {"dairy"}
MEAT_CATS = {"meat"}
FISH_CATS = {"fish"}
SHELLFISH_CATS = {"seafood"}
NUT_CATS = {"nut"}
ALCOHOL_CATS = {"beverage alcoholic"}
GLUTEN_CATS = {"bakery", "cereal"}
EGG_NAMES = re.compile(r"\begg\b", re.I)
SOY_NAMES = re.compile(r"\b(soy|soybean|tofu|tempeh|miso|edamame)\b", re.I)
PORK_NAMES = re.compile(r"\b(pork|ham|bacon|prosciutto|lard|pancetta|chorizo|salami|sausage)\b", re.I)
ALCOHOL_NAMES = re.compile(r"\b(mirin|sake|wine|beer|rum|gin|vodka|whisky|brandy|champagne|cider|arrack|mead|port|sherry|vermouth|absinthe|bourbon|cognac|tequila|liqueur)\b", re.I)
HONEY_NAMES = re.compile(r"\bhoney\b", re.I)
GELATIN_NAMES = re.compile(r"\bgelatin\b", re.I)
GLUTEN_FREE_NAMES = re.compile(
    r"\b(rice|corn|maize|oat|millet|sorghum|quinoa|buckwheat|amaranth|teff|popcorn|sweetcorn)\b", re.I
)

def classify_dietary(cat: str, name: str) -> dict:
    cat_l = cat.lower()
    name_l = name.lower()

    allergens = []
    if cat_l in DAIRY_CATS:
        allergens.append("dairy")
    if cat_l in FISH_CATS:
        allergens.append("fish")
    if cat_l in SHELLFISH_CATS:
        allergens.append("shellfish")
    if cat_l in NUT_CATS:
        allergens.append("tree-nuts")
    if cat_l in GLUTEN_CATS and not GLUTEN_FREE_NAMES.search(name):
        allergens.append("gluten")
    if EGG_NAMES.search(name):
        allergens.append("eggs")
    if SOY_NAMES.search(name):
        allergens.append("soy")

    is_meat = cat_l in MEAT_CATS
    is_fish = cat_l in FISH_CATS
    is_shellfish = cat_l in SHELLFISH_CATS
    is_dairy = cat_l in DAIRY_CATS
    is_egg = bool(EGG_NAMES.search(name))
    is_alcohol = cat_l in ALCOHOL_CATS or bool(ALCOHOL_NAMES.search(name))
    is_pork = bool(PORK_NAMES.search(name))
    is_honey = bool(HONEY_NAMES.search(name))
    is_gelatin = bool(GELATIN_NAMES.search(name))
    is_animal = is_meat or is_fish or is_shellfish or is_dairy or is_egg or is_honey or is_gelatin

    dietary = {
        "vegan": not is_animal,
        "vegetarian": not is_meat and not is_fish and not is_shellfish and not is_gelatin,
        "glutenFree": "gluten" not in allergens,
        "dairyFree": not is_dairy,
        "nutFree": cat_l not in NUT_CATS,
        "eggFree": not is_egg,
        "alcoholFree": not is_alcohol,
        "halal": not is_pork and not is_alcohol,
        "kosher": not is_shellfish and not is_pork,
    }

    return {"dietary": dietary, "allergens": allergens}


# ── Seasonality ──────────────────────────────────────────────────

SEASON_MAP = {
    # Spring
    "asparagus": ["spring"], "artichoke": ["spring"], "rhubarb": ["spring"],
    "pea": ["spring", "summer"], "radish": ["spring", "summer"],
    "green onion": ["spring"], "spring onion": ["spring"],
    # Summer
    "tomato": ["summer"], "watermelon": ["summer"], "cantaloupe": ["summer"],
    "peach": ["summer"], "nectarine": ["summer"], "plum": ["summer"],
    "zucchini": ["summer"], "eggplant": ["summer"], "bell pepper": ["summer"],
    "corn": ["summer"], "sweetcorn": ["summer"], "cucumber": ["summer"],
    "blueberry": ["summer"], "raspberry": ["summer"], "blackberry": ["summer"],
    "cherry": ["summer"], "apricot": ["summer"], "fig": ["summer", "fall"],
    "melon": ["summer"], "okra": ["summer"],
    # Fall
    "apple": ["fall"], "pear": ["fall"], "grape": ["fall"],
    "pumpkin": ["fall"], "squash": ["fall"], "sweet potato": ["fall"],
    "cranberry": ["fall"], "persimmon": ["fall"], "pomegranate": ["fall"],
    "quince": ["fall"],
    # Winter
    "lemon": ["winter", "spring"], "orange": ["winter"],
    "grapefruit": ["winter"], "tangerine": ["winter"], "mandarin": ["winter"],
    "clementine": ["winter"], "kale": ["winter"], "turnip": ["winter"],
    "parsnip": ["winter"], "rutabaga": ["winter"], "brussels sprout": ["winter"],
    "blood orange": ["winter"],
    # Year-round (not tagged — null means year-round or N/A)
    # Tropical (mostly year-round but peak seasons)
    "mango": ["spring", "summer"], "pineapple": ["spring", "summer"],
    "papaya": ["summer"], "coconut": ["fall", "winter"],
    "passion fruit": ["summer"], "guava": ["winter"],
    "lychee": ["summer"], "banana": ["year-round"],
    "avocado": ["spring", "summer"],
    # Multi-season vegetables
    "carrot": ["fall", "winter"], "beet": ["fall", "winter"],
    "cabbage": ["fall", "winter"], "cauliflower": ["fall", "winter"],
    "broccoli": ["fall", "spring"], "celery": ["fall", "winter"],
    "spinach": ["spring", "fall"], "lettuce": ["spring", "summer"],
    "leek": ["fall", "winter"],
    # Herbs (growing season)
    "basil": ["summer"], "cilantro": ["spring", "fall"],
    "dill": ["spring", "summer"], "mint": ["summer"],
    "parsley": ["spring", "summer", "fall"], "tarragon": ["summer"],
    "chive": ["spring", "summer"], "oregano": ["summer"],
    "thyme": ["summer"], "rosemary": ["year-round"],
    "sage": ["fall", "winter"],
}

def get_season(name: str) -> list | None:
    name_l = name.lower()
    if name_l in SEASON_MAP:
        s = SEASON_MAP[name_l]
        return None if s == ["year-round"] else s
    # Try partial match for compound names like "black cherry"
    for key, val in SEASON_MAP.items():
        if key in name_l or name_l in key:
            return None if val == ["year-round"] else val
    return None


# ── Top flavor profile (from compounds) ─────────────────────────

FLAVOR_OVERRIDES = {
    "mirin": ["sweet", "fruity", "umami", "mild", "alcoholic"],
}

def get_flavor_profile(compound_ids: list, name: str = "") -> list:
    """Get the top 5 flavor descriptors for an ingredient based on its compounds."""
    if name.lower() in FLAVOR_OVERRIDES:
        return FLAVOR_OVERRIDES[name.lower()]
    counts = defaultdict(int)
    for cid in compound_ids:
        c = compound_map.get(cid)
        if not c:
            continue
        for fp in c.get("flavorProfile", []):
            counts[fp.lower()] += 1
    # Sort by frequency, return top 5
    sorted_flavors = sorted(counts.items(), key=lambda x: -x[1])
    return [f for f, _ in sorted_flavors[:5]]


# ── Top pairings & substitutes ───────────────────────────────────

print("Computing pairing index...")
# Build per-ingredient pairing index, sorted by overlap score
pairing_index = defaultdict(list)
for p in pairings:
    a, b = p["ingredientA"], p["ingredientB"]
    score = p["overlapScore"]
    shared = len(p.get("sharedCompounds", []))
    pairing_index[a].append((b, score, shared))
    pairing_index[b].append((a, score, shared))

# Sort by overlap score descending
for k in pairing_index:
    pairing_index[k].sort(key=lambda x: -x[1])

# Build name map
id_to_name = {ing["id"]: ing["name"] for ing in ingredients}


# ── Description generation ───────────────────────────────────────

CATEGORY_LABELS = {
    "fruit": "fruit", "berry": "berry", "fruit citrus": "citrus fruit",
    "fruit-berry": "berry", "fruit essence": "fruit essence",
    "vegetable": "vegetable", "cabbage": "cruciferous vegetable",
    "vegetable tuber": "tuber", "vegetable root": "root vegetable",
    "vegetable fruit": "fruit vegetable", "vegetable stem": "stem vegetable",
    "gourd": "gourd",
    "herb": "herb", "spice": "spice",
    "essential oil": "essential oil", "flower": "edible flower",
    "nut": "nut", "legume": "legume", "seed": "seed",
    "cereal": "cereal grain", "maize": "corn product", "bakery": "bakery product",
    "dairy": "dairy product",
    "meat": "meat", "seafood": "seafood", "fish": "fish",
    "beverage": "beverage", "beverage alcoholic": "alcoholic beverage",
    "beverage caffeinated": "caffeinated beverage",
    "plant": "plant-based ingredient", "plant derivative": "plant derivative",
    "fungus": "mushroom/fungus", "additive": "food additive", "dish": "prepared dish",
}

def generate_description(ing: dict, meta: dict, flavor_profile: list, top_pair_names: list) -> str:
    name = ing["name"].title()
    cat_label = CATEGORY_LABELS.get(ing["category"], ing["category"])
    compound_count = len(ing["compoundIds"])
    cuisines = ing.get("cuisines", [])
    sci_name = meta.get("scientificName") if meta else None

    # Handle a/an
    article = "an" if cat_label[0].lower() in "aeiou" else "a"
    opening = f"{name} is {article} {cat_label}"
    if sci_name and sci_name.lower() not in ("n/a", "", "na", "-"):
        opening += f" ({sci_name})"
    opening += f" with {compound_count} known flavor compounds" if compound_count > 0 else ""

    parts = [opening]

    if flavor_profile:
        notes = ", ".join(flavor_profile[:3])
        parts.append(f"Its dominant notes are {notes}")

    if cuisines:
        top_cuisines = cuisines[:3]
        if len(top_cuisines) == 1:
            parts.append(f"Commonly used in {top_cuisines[0]} cuisine")
        else:
            parts.append(f"Commonly used in {', '.join(top_cuisines[:-1])} and {top_cuisines[-1]} cuisines")

    if top_pair_names:
        parts.append(f"Pairs well with {', '.join(top_pair_names[:3])}")

    desc = ". ".join(parts) + "."
    desc = desc.replace("..", ".")
    return desc


# ── Main enrichment loop ─────────────────────────────────────────

print("Enriching ingredients...")
enriched = []
stats = defaultdict(int)

for ing in ingredients:
    name_l = ing["name"].lower().strip()
    meta = flavordb_meta.get(name_l, {})

    # Identity
    ing["aliases"] = meta.get("synonyms", [])
    ing["scientificName"] = meta.get("scientificName")
    ing["entityId"] = meta.get("entityId")

    # Classification (keep existing category, add broader foodGroup)
    ing["foodGroup"] = CATEGORY_LABELS.get(ing["category"], ing["category"]).title()

    # Flavor profile
    flavor_profile = get_flavor_profile(ing["compoundIds"], ing["name"])
    ing["flavorProfile"] = flavor_profile

    # Dietary & allergens
    dietary_info = classify_dietary(ing["category"], ing["name"])
    ing["dietary"] = dietary_info["dietary"]
    ing["allergens"] = dietary_info["allergens"]

    # Seasonality
    season = get_season(ing["name"])
    ing["season"] = season

    # Pairings & substitutes
    pairs = pairing_index.get(ing["id"], [])
    ing["pairingCount"] = len(pairs)
    ing["topPairings"] = [pid for pid, _, _ in pairs[:5]]
    # Substitutes = highest overlap (most similar compound profile)
    ing["substitutes"] = [pid for pid, score, _ in pairs[:3] if score >= 0.15]

    # Top pairing names for description
    top_pair_names = [id_to_name.get(pid, "").title() for pid in ing["topPairings"][:3]]
    top_pair_names = [n for n in top_pair_names if n]

    # Description
    ing["description"] = generate_description(ing, meta, flavor_profile, top_pair_names)

    # Nutrition (placeholder — will be filled from FooDB if available)
    ing["nutrition"] = None

    # Stats
    if ing["dietary"]["vegan"]: stats["vegan"] += 1
    if ing["dietary"]["vegetarian"]: stats["vegetarian"] += 1
    if ing["dietary"]["glutenFree"]: stats["gluten_free"] += 1
    if ing["dietary"]["halal"]: stats["halal"] += 1
    if ing["dietary"]["kosher"]: stats["kosher"] += 1
    if ing["allergens"]: stats["has_allergens"] += 1
    if ing["season"]: stats["has_season"] += 1
    if ing["scientificName"]: stats["has_sci_name"] += 1
    stats["total"] += 1

    enriched.append(ing)

# ── Write output ─────────────────────────────────────────────────

print(f"\nWriting enriched data to {ENRICHED_OUT}...")
with open(ENRICHED_OUT, "w") as f:
    json.dump(enriched, f, separators=(",", ":"))

# Copy to app public data
app_out = APP_DATA / "ingredients.json"
print(f"Copying to {app_out}...")
shutil.copy2(ENRICHED_OUT, app_out)

# ── Summary ──────────────────────────────────────────────────────

print("\n" + "=" * 50)
print("ENRICHMENT SUMMARY")
print("=" * 50)
total = stats["total"]
print(f"Total ingredients:     {total}")
print(f"With scientific name:  {stats['has_sci_name']} ({100*stats['has_sci_name']//total}%)")
print(f"With seasonality:      {stats['has_season']} ({100*stats['has_season']//total}%)")
print(f"With allergen tags:    {stats['has_allergens']} ({100*stats['has_allergens']//total}%)")
print(f"Vegan:                 {stats['vegan']} ({100*stats['vegan']//total}%)")
print(f"Vegetarian:            {stats['vegetarian']} ({100*stats['vegetarian']//total}%)")
print(f"Gluten-free:           {stats['gluten_free']} ({100*stats['gluten_free']//total}%)")
print(f"Halal:                 {stats['halal']} ({100*stats['halal']//total}%)")
print(f"Kosher:                {stats['kosher']} ({100*stats['kosher']//total}%)")

# Field completeness
fields = ["aliases", "scientificName", "entityId", "foodGroup", "flavorProfile",
          "dietary", "allergens", "season", "pairingCount", "topPairings",
          "substitutes", "description", "nutrition"]
print(f"\nNew fields added: {len(fields)}")
for field in fields:
    filled = sum(1 for ing in enriched if ing.get(field) not in (None, [], 0, ""))
    pct = 100 * filled // total
    print(f"  {field:20s}: {filled:4d}/{total} ({pct}%)")

print(f"\nOutput size: {os.path.getsize(ENRICHED_OUT) / 1024:.0f} KB")
print("Done!")
