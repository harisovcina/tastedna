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
# Read from the base pairings (original compound-based, never overwritten by enrichment)
PAIRINGS_BASE = PROCESSED / "pairings-frontend-base.json"
PAIRINGS_IN = PAIRINGS_BASE
ENRICHED_OUT = PROCESSED / "ingredients.json"
RECIPE_POPULARITY_IN = PROCESSED / "recipe-popularity.json"
RECIPE_COOCCURRENCE_IN = PROCESSED / "recipe-cooccurrence.json"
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
print(f"  {len(pairings)} base pairings")

# ── Load recipe popularity & co-occurrence (optional) ────────────

recipe_popularity: dict = {}
recipe_cooccurrence: dict = {}

if RECIPE_POPULARITY_IN.exists():
    print("Loading recipe popularity data...")
    with open(RECIPE_POPULARITY_IN) as f:
        recipe_popularity = json.load(f)
    print(f"  {len(recipe_popularity)} ingredients with recipe data")
else:
    print("  (recipe-popularity.json not found — skipping recipe enrichment)")

if RECIPE_COOCCURRENCE_IN.exists():
    print("Loading recipe co-occurrence data...")
    with open(RECIPE_COOCCURRENCE_IN) as f:
        recipe_cooccurrence = json.load(f)
    print(f"  {len(recipe_cooccurrence)} pairs with co-occurrence data")
else:
    print("  (recipe-cooccurrence.json not found — skipping co-occurrence enrichment)")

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

# ── Flavor Taxonomy ──────────────────────────────────────────────
# Groups 598 raw compound descriptors into meaningful culinary categories.
# Each category has a display label and IDF-like weight (rarer = more informative).

FLAVOR_TAXONOMY: dict[str, tuple[str, float]] = {
    # --- Savory / Umami (rare & highly informative) ---
    "meaty": ("savory", 3.0), "meat": ("savory", 3.0), "beefy": ("savory", 3.0),
    "beef": ("savory", 3.0), "roasted meat": ("savory", 3.0), "roast beef": ("savory", 3.0),
    "chicken": ("savory", 3.0), "lamb": ("savory", 3.0), "pork": ("savory", 3.0),
    "brothy": ("savory", 3.0), "bouillon": ("savory", 3.0), "gravy": ("savory", 3.0),
    "soup": ("savory", 3.0), "meat broth": ("savory", 3.0), "bacon": ("savory", 3.0),
    "sausage": ("savory", 3.0), "ham": ("savory", 3.0),
    "mushroom": ("umami", 3.0), "truffle": ("umami", 3.0), "fungal": ("umami", 2.5),
    "cheese": ("umami", 2.5), "cheesy": ("umami", 2.5), "roquefort cheese": ("umami", 2.5),
    "fermented": ("umami", 2.5), "yeast": ("umami", 2.0), "yeasty": ("umami", 2.0),
    "soy": ("umami", 2.5), "miso": ("umami", 2.5),
    # --- Smoky / Roasted ---
    "smoky": ("smoky", 2.5), "smoke": ("smoky", 2.5), "smoked": ("smoky", 2.5),
    "roasted": ("roasted", 2.5), "roast": ("roasted", 2.5), "toasted": ("roasted", 2.5),
    "burnt": ("roasted", 2.0), "coffee": ("roasted", 2.5), "cocoa": ("roasted", 2.5),
    "chocolate": ("roasted", 2.5), "malt": ("roasted", 2.0), "malty": ("roasted", 2.0),
    "popcorn": ("roasted", 2.0), "baked": ("roasted", 2.0), "bready": ("roasted", 2.0),
    "bread": ("roasted", 2.0), "caramel": ("caramel", 2.5), "caramellic": ("caramel", 2.5),
    "toffee": ("caramel", 2.5), "butterscotch": ("caramel", 2.5), "maple": ("caramel", 2.5),
    "burnt sugar": ("caramel", 2.5), "molasses": ("caramel", 2.5),
    # --- Nutty / Toasted ---
    "nutty": ("nutty", 2.0), "nut": ("nutty", 2.0), "almond": ("nutty", 2.0),
    "hazelnut": ("nutty", 2.0), "peanut": ("nutty", 2.0), "walnut": ("nutty", 2.0),
    "coconut": ("nutty", 2.0), "pistachio": ("nutty", 2.0), "cashew": ("nutty", 2.0),
    "roasted nuts": ("nutty", 2.5), "roasted nut": ("nutty", 2.5), "nut skin": ("nutty", 2.0),
    # --- Creamy / Fatty / Dairy ---
    "creamy": ("creamy", 2.0), "buttery": ("creamy", 2.5), "butter": ("creamy", 2.5),
    "milky": ("creamy", 2.0), "milk": ("creamy", 2.0), "dairy": ("creamy", 2.0),
    "cream": ("creamy", 2.0), "fatty": ("fatty", 1.5), "fat": ("fatty", 1.5),
    "oily": ("fatty", 1.5), "waxy": ("fatty", 1.2), "tallow": ("fatty", 1.5),
    "lard": ("fatty", 1.5),
    # --- Spicy / Pungent ---
    "spicy": ("spicy", 2.0), "pungent": ("spicy", 2.0), "peppery": ("spicy", 2.5),
    "pepper": ("spicy", 2.0), "hot": ("spicy", 2.0), "warm": ("spicy", 1.8),
    "clove": ("spicy", 2.0), "cinnamon": ("spicy", 2.0), "anise": ("spicy", 2.0),
    "licorice": ("spicy", 2.0), "cumin": ("spicy", 2.0), "curry": ("spicy", 2.5),
    "ginger": ("spicy", 2.0), "horseradish": ("spicy", 2.5), "mustard": ("spicy", 2.5),
    "wasabi": ("spicy", 2.5), "radish": ("spicy", 2.0),
    # --- Herbaceous ---
    "herbal": ("herbal", 1.8), "herb": ("herbal", 1.8), "herbaceous": ("herbal", 1.8),
    "minty": ("herbal", 2.0), "mint": ("herbal", 2.0), "eucalyptus": ("herbal", 2.0),
    "camphor": ("herbal", 1.8), "thyme": ("herbal", 2.0), "basil": ("herbal", 2.0),
    "rosemary": ("herbal", 2.0), "dill": ("herbal", 2.0), "fennel": ("herbal", 2.0),
    "tarragon": ("herbal", 2.0), "parsley": ("herbal", 2.0),
    # --- Earthy / Woody ---
    "earthy": ("earthy", 2.0), "earth": ("earthy", 2.0), "woody": ("earthy", 1.5),
    "wood": ("earthy", 1.5), "mossy": ("earthy", 2.0), "moss": ("earthy", 2.0),
    "hay": ("earthy", 2.0), "tobacco": ("earthy", 2.0), "leather": ("earthy", 2.0),
    "cedar": ("earthy", 2.0), "pine": ("earthy", 2.0), "resinous": ("earthy", 1.8),
    "soil": ("earthy", 2.5), "root": ("earthy", 2.0), "beet": ("earthy", 2.5),
    # --- Floral ---
    "floral": ("floral", 1.2), "flower": ("floral", 1.2), "rose": ("floral", 1.8),
    "jasmine": ("floral", 1.8), "violet": ("floral", 1.8), "lavender": ("floral", 2.0),
    "geranium": ("floral", 1.5), "lily": ("floral", 1.5), "honey": ("floral", 2.0),
    "honeysuckle": ("floral", 2.0), "orange blossom": ("floral", 2.0),
    # --- Citrus ---
    "citrus": ("citrus", 2.0), "lemon": ("citrus", 2.0), "lime": ("citrus", 2.0),
    "orange": ("citrus", 1.8), "grapefruit": ("citrus", 2.0), "mandarin": ("citrus", 2.0),
    "bergamot": ("citrus", 2.0), "tangy": ("citrus", 2.0), "tart": ("citrus", 2.0),
    # --- Fruity (common but keep with lower weight) ---
    "fruity": ("fruity", 0.5), "fruit": ("fruity", 0.5), "tropical": ("tropical", 1.8),
    "berry": ("berry", 2.0), "apple": ("fruity", 1.2), "pear": ("fruity", 1.2),
    "peach": ("fruity", 1.5), "apricot": ("fruity", 1.5), "cherry": ("fruity", 1.5),
    "banana": ("fruity", 1.5), "pineapple": ("tropical", 2.0), "mango": ("tropical", 2.0),
    "melon": ("fruity", 1.2), "grape": ("fruity", 1.2), "strawberry": ("berry", 2.0),
    "raspberry": ("berry", 2.0), "blackberry": ("berry", 2.0), "blueberry": ("berry", 2.0),
    "cranberry": ("berry", 2.0), "plum": ("fruity", 1.5), "fig": ("fruity", 1.8),
    "passion fruit": ("tropical", 2.0), "coconut": ("tropical", 2.0),
    # --- Sweet (very common, heavily penalized) ---
    "sweet": ("sweet", 0.3), "sugary": ("sweet", 0.3), "sugar": ("sweet", 0.3),
    "candy": ("sweet", 0.5), "vanilla": ("vanilla", 2.5), "vanillin": ("vanilla", 2.5),
    # --- Sour / Acidic ---
    "sour": ("sour", 1.8), "acidic": ("sour", 1.8), "acid": ("sour", 1.5),
    "vinegar": ("sour", 2.0), "acetic": ("sour", 2.0), "sharp": ("sour", 1.5),
    # --- Bitter ---
    "bitter": ("bitter", 0.4),  # very common, penalize
    # --- Sulfurous / Allium ---
    "sulfurous": ("sulfurous", 2.5), "sulfury": ("sulfurous", 2.5), "sulfur": ("sulfurous", 2.5),
    "onion": ("sulfurous", 2.5), "garlic": ("sulfurous", 2.5), "alliaceous": ("sulfurous", 2.5),
    "cabbage": ("sulfurous", 2.0), "egg": ("sulfurous", 2.0),
    # --- Marine / Fishy ---
    "fishy": ("marine", 3.0), "fish": ("marine", 3.0), "shellfish": ("marine", 3.0),
    "seaweed": ("marine", 3.0), "briny": ("marine", 3.0), "oceanic": ("marine", 3.0),
    "shrimp": ("marine", 3.0), "clam": ("marine", 3.0),
    # --- Green / Vegetal (common, lower weight) ---
    "green": ("green", 0.4), "grassy": ("green", 0.6), "grass": ("green", 0.6),
    "leafy": ("green", 0.8), "leaf": ("green", 0.7), "vegetable": ("vegetal", 1.5),
    "celery": ("vegetal", 2.0), "cucumber": ("vegetal", 2.0), "tomato": ("vegetal", 2.5),
    "potato": ("vegetal", 2.0), "bell": ("vegetal", 2.0), "pea": ("vegetal", 2.0),
    # --- Alcoholic / Fermented ---
    "alcoholic": ("alcoholic", 2.0), "wine": ("alcoholic", 1.8), "rum": ("alcoholic", 2.0),
    "brandy": ("alcoholic", 2.0), "whiskey": ("alcoholic", 2.0), "cognac": ("alcoholic", 2.0),
    "beer": ("alcoholic", 2.0),
    # --- Misc (penalize non-descriptive or unpleasant UX terms) ---
    "very mild": ("mild", 0.1), "mild": ("mild", 0.1), "bland": ("mild", 0.1),
    "faint": ("mild", 0.1), "weak": ("mild", 0.1), "odorless": ("mild", 0.0),
    "natural": ("mild", 0.1), "pleasant": ("mild", 0.1),
    # Suppress unpleasant descriptors — real for chemistry, bad for UX
    "rancid": ("funky", 0.8), "putrid": ("funky", 0.3), "fecal": ("funky", 0.2),
    "sweaty": ("funky", 0.5), "sweat": ("funky", 0.5), "animal": ("funky", 0.8),
    "sickening": ("mild", 0.0), "repulsive": ("mild", 0.0), "unpleasant": ("mild", 0.0),
    "stinky": ("funky", 0.3), "dirty": ("funky", 0.3), "cadaverous": ("mild", 0.0),
    "catty": ("funky", 0.3), "cat-urine": ("mild", 0.0), "urine": ("mild", 0.0),
    "ammonia": ("funky", 0.3), "ammoniacal": ("funky", 0.3),
    # Chemical/technical terms — suppress
    "chemical": ("mild", 0.1), "solvent": ("mild", 0.1), "plastic": ("mild", 0.1),
    "rubber": ("mild", 0.1), "rubbery": ("mild", 0.1), "gasoline": ("mild", 0.1),
    "paint": ("mild", 0.1), "painty": ("mild", 0.1), "turpentine": ("mild", 0.1),
    "phenolic": ("smoky", 0.8), "phenol": ("smoky", 0.8), "medicinal": ("herbal", 0.5),
    "soapy": ("floral", 0.5), "soap": ("floral", 0.5),
}

# Fallback: unmapped descriptors get weight 1.0 and keep their raw name
UNMAPPED_WEIGHT = 1.0

FLAVOR_OVERRIDES: dict[str, list[str]] = {
    "mirin": ["sweet", "umami", "fruity", "alcoholic", "caramel"],
    "salt": ["salty", "mineral", "clean"],
    "water": ["neutral", "clean"],
    "sodium bicarbonate": ["neutral", "mineral"],
}


def get_flavor_profile(compound_ids: list, name: str = "", category: str = "") -> list:
    """Compute the top 5 flavor profile labels using taxonomy-weighted scoring."""
    if name.lower() in FLAVOR_OVERRIDES:
        return FLAVOR_OVERRIDES[name.lower()]

    # Accumulate weighted scores per taxonomy category
    category_scores: dict[str, float] = defaultdict(float)

    for cid in compound_ids:
        c = compound_map.get(cid)
        if not c:
            continue
        for fp in c.get("flavorProfile", []):
            fp_lower = fp.lower().strip()
            if fp_lower in FLAVOR_TAXONOMY:
                label, weight = FLAVOR_TAXONOMY[fp_lower]
                category_scores[label] += weight
            else:
                # Unmapped descriptor — keep raw, modest weight
                category_scores[fp_lower] += UNMAPPED_WEIGHT

    if not category_scores:
        return []

    # Remove "mild" / noise categories unless they're the only thing
    noise = {"mild"}
    if len(category_scores) > len(noise):
        for n in noise:
            category_scores.pop(n, None)

    # Sort by weighted score descending
    ranked = sorted(category_scores.items(), key=lambda x: -x[1])
    return [label for label, _ in ranked[:5]]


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
    flavor_profile = get_flavor_profile(ing["compoundIds"], ing["name"], ing["category"])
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

    # Recipe popularity (from RecipeNLG)
    rp = recipe_popularity.get(ing["id"])
    ing["recipePopularity"] = rp if rp else None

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

# ── Enrich pairings with recipe co-occurrence ────────────────────

if recipe_cooccurrence:
    print("\nEnriching pairings with recipe co-occurrence...")
    enriched_pairs = 0
    # Track existing pairs so we don't duplicate them
    existing_pairs: set[str] = set()
    for p in pairings:
        id_a, id_b = p["ingredientA"], p["ingredientB"]
        pair_key = f"{min(id_a, id_b)}||{max(id_a, id_b)}"
        existing_pairs.add(pair_key)
        p["source"] = "compound"
        cooc = recipe_cooccurrence.get(pair_key)
        if cooc:
            p["recipeCooccurrence"] = cooc.get("cooccurrenceScore", 0)
            p["recipeCount"] = cooc.get("cooccurrenceCount", 0)
            enriched_pairs += 1
        else:
            p["recipeCooccurrence"] = 0
            p["recipeCount"] = 0
    print(f"  {enriched_pairs}/{len(pairings)} compound pairings enriched with recipe data")

    # Generate recipe-backed pairings: pairs not in existing compound pairings
    # that have meaningful co-occurrence (PMI score >= 0.10 AND raw count >= 50)
    MIN_PMI_SCORE = 0.10
    MIN_RAW_COUNT = 50
    valid_ingr_ids = {ing["id"] for ing in enriched}

    # Build compound sets for overlap calculation on recipe-only pairs
    ingr_compound_sets: dict[str, set] = {}
    for ing in enriched:
        ingr_compound_sets[ing["id"]] = set(ing.get("compoundIds", []))

    recipe_only_count = 0
    for pair_key, cooc in recipe_cooccurrence.items():
        if pair_key in existing_pairs:
            continue
        if cooc.get("cooccurrenceScore", 0) < MIN_PMI_SCORE:
            continue
        if cooc.get("cooccurrenceCount", 0) < MIN_RAW_COUNT:
            continue

        id_a, id_b = pair_key.split("||")
        if id_a not in valid_ingr_ids or id_b not in valid_ingr_ids:
            continue

        # Compute actual compound overlap (may be 0-2 shared, below the merge.py threshold)
        set_a = ingr_compound_sets.get(id_a, set())
        set_b = ingr_compound_sets.get(id_b, set())
        shared = set_a & set_b
        union = set_a | set_b
        overlap = len(shared) / len(union) if union else 0

        pairings.append({
            "ingredientA": id_a,
            "ingredientB": id_b,
            "sharedCompounds": sorted(shared),
            "overlapScore": round(overlap, 4),
            "cuisineFrequency": {},
            "recipeCooccurrence": cooc.get("cooccurrenceScore", 0),
            "recipeCount": cooc.get("cooccurrenceCount", 0),
            "source": "recipe",
        })
        recipe_only_count += 1

    print(f"  {recipe_only_count} new recipe-backed pairings added")
    print(f"  Total pairings: {len(pairings)} (compound: {len(existing_pairs)}, recipe: {recipe_only_count})")

# ── Write output ─────────────────────────────────────────────────

print(f"\nWriting enriched data to {ENRICHED_OUT}...")
with open(ENRICHED_OUT, "w") as f:
    json.dump(enriched, f, separators=(",", ":"))

# Write enriched pairings
pairings_out = PROCESSED / "pairings-frontend.json"
print(f"Writing enriched pairings to {pairings_out}...")
with open(pairings_out, "w") as f:
    json.dump(pairings, f, separators=(",", ":"))

# Copy to app public data
app_out = APP_DATA / "ingredients.json"
print(f"Copying to {app_out}...")
shutil.copy2(ENRICHED_OUT, app_out)

app_pairings_out = APP_DATA / "pairings-frontend.json"
print(f"Copying to {app_pairings_out}...")
shutil.copy2(pairings_out, app_pairings_out)

# Generate pairing-index.json (lightweight index for Flavor Lab + chord diagram)
print("Generating pairing-index.json...")
pairing_index_out = []
for p in pairings:
    entry: dict = {
        "a": p["ingredientA"],
        "b": p["ingredientB"],
        "s": p["overlapScore"],
        "n": len(p.get("sharedCompounds", [])),
    }
    # Include traditional score if present
    t = p.get("traditionalScore")
    if t and t > 0:
        entry["t"] = round(t, 3)
    # Include recipe co-occurrence if present
    r = p.get("recipeCooccurrence")
    if r and r > 0:
        entry["r"] = round(r, 4)
    # Include raw recipe count
    rc = p.get("recipeCount")
    if rc and rc > 0:
        entry["rc"] = rc
    pairing_index_out.append(entry)

pairing_index_path = PROCESSED / "pairing-index.json"
with open(pairing_index_path, "w") as f:
    json.dump(pairing_index_out, f, separators=(",", ":"))
app_pairing_index = APP_DATA / "pairing-index.json"
shutil.copy2(pairing_index_path, app_pairing_index)
print(f"  {len(pairing_index_out)} entries ({os.path.getsize(pairing_index_path) / 1024:.0f} KB)")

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
          "substitutes", "description", "nutrition", "recipePopularity"]
print(f"\nNew fields added: {len(fields)}")
for field in fields:
    filled = sum(1 for ing in enriched if ing.get(field) not in (None, [], 0, ""))
    pct = 100 * filled // total
    print(f"  {field:20s}: {filled:4d}/{total} ({pct}%)")

print(f"\nOutput size: {os.path.getsize(ENRICHED_OUT) / 1024:.0f} KB")
print("Done!")
