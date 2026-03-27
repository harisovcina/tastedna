#!/usr/bin/env python3
"""
TasteDNA Recipe Popularity & Co-occurrence Pipeline
====================================================
Processes RecipeNLG (2.2M recipes) to extract:
  - Per-ingredient popularity (recipe count, normalized score, rank)
  - Per-pair co-occurrence (raw count, normalized PMI score)

Outputs:
  - data/processed/recipe-popularity.json
  - data/processed/recipe-cooccurrence.json

Usage:
  1. Download full_dataset.csv from https://recipenlg.cs.put.poznan.pl/dataset
  2. Place it at data/raw/recipenlg/full_dataset.csv
  3. Run: python recipe_popularity.py
"""

from __future__ import annotations

import csv
import json
import math
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from rapidfuzz import fuzz, process

# ── Paths ────────────────────────────────────────────────────────

BASE = Path(__file__).parent
RAW_CSV = BASE / "raw" / "recipenlg" / "full_dataset.csv"
PROCESSED = BASE / "processed"
INGREDIENTS_IN = PROCESSED / "ingredients.json"
POPULARITY_OUT = PROCESSED / "recipe-popularity.json"
COOCCURRENCE_OUT = PROCESSED / "recipe-cooccurrence.json"

# ── Reused from merge.py ─────────────────────────────────────────

def normalize_name(name: str) -> str:
    """Normalize ingredient name for matching."""
    name = name.lower().strip()
    name = name.replace("_", " ")
    name = re.sub(r"\s+", " ", name)
    return name


# Manual synonym map (extended from merge.py)
SYNONYMS: dict[str, str] = {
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
    # RecipeNLG-specific expansions
    "all-purpose flour": "wheat",
    "all purpose flour": "wheat",
    "ap flour": "wheat",
    "bread flour": "wheat",
    "cake flour": "wheat",
    "self-rising flour": "wheat",
    "self rising flour": "wheat",
    "plain flour": "wheat",
    "whole wheat flour": "wheat",
    "confectioners sugar": "sugar",
    "powdered sugar": "sugar",
    "brown sugar": "sugar",
    "granulated sugar": "sugar",
    "caster sugar": "sugar",
    "icing sugar": "sugar",
    "light brown sugar": "sugar",
    "dark brown sugar": "sugar",
    "unsalted butter": "butter",
    "salted butter": "butter",
    "margarine": "butter",
    "heavy cream": "cream",
    "heavy whipping cream": "cream",
    "whipping cream": "cream",
    "sour cream": "cream",
    "double cream": "cream",
    "half and half": "cream",
    "half-and-half": "cream",
    "cream cheese": "cream",
    "olive oil": "olive",
    "extra virgin olive oil": "olive",
    "vegetable oil": "soybean",
    "canola oil": "rapeseed",
    "peanut oil": "peanut",
    "sesame oil": "sesame",
    "coconut oil": "coconut",
    "baking soda": "sodium bicarbonate",
    "baking powder": "sodium bicarbonate",
    "kosher salt": "salt",
    "sea salt": "salt",
    "table salt": "salt",
    "black pepper": "pepper",
    "ground black pepper": "pepper",
    "white pepper": "pepper",
    "cayenne pepper": "cayenne",
    "red pepper flakes": "cayenne",
    "crushed red pepper": "cayenne",
    "chili powder": "chili pepper",
    "jalapeno": "chili pepper",
    "serrano": "chili pepper",
    "poblano": "chili pepper",
    "habanero": "chili pepper",
    "green onions": "green onion",
    "shallots": "shallot",
    "cloves garlic": "garlic",
    "garlic cloves": "garlic",
    "minced garlic": "garlic",
    "garlic powder": "garlic",
    "onion powder": "onion",
    "dried oregano": "oregano",
    "dried basil": "basil",
    "dried thyme": "thyme",
    "dried parsley": "parsley",
    "dried rosemary": "rosemary",
    "dried dill": "dill",
    "fresh basil": "basil",
    "fresh thyme": "thyme",
    "fresh parsley": "parsley",
    "fresh rosemary": "rosemary",
    "fresh dill": "dill",
    "fresh mint": "mint",
    "fresh cilantro": "coriander",
    "fresh ginger": "ginger",
    "ground ginger": "ginger",
    "ground cinnamon": "cinnamon",
    "ground cumin": "cumin",
    "ground nutmeg": "nutmeg",
    "ground cloves": "clove",
    "ground allspice": "allspice",
    "ground cardamom": "cardamom",
    "ground coriander": "coriander",
    "ground turmeric": "turmeric",
    "chili flakes": "cayenne",
    "smoked paprika": "paprika",
    "sweet paprika": "paprika",
    "hot paprika": "paprika",
    "tomato paste": "tomato",
    "tomato sauce": "tomato",
    "crushed tomatoes": "tomato",
    "diced tomatoes": "tomato",
    "tomato puree": "tomato",
    "canned tomatoes": "tomato",
    "cherry tomatoes": "tomato",
    "roma tomatoes": "tomato",
    "sun dried tomatoes": "tomato",
    "sun-dried tomatoes": "tomato",
    "soy sauce": "soybean",
    "worcestershire sauce": "tamarind",
    "fish sauce": "anchovy",
    "oyster sauce": "oyster",
    "hoisin sauce": "soybean",
    "teriyaki sauce": "soybean",
    "hot sauce": "cayenne",
    "tabasco": "cayenne",
    "sriracha": "chili pepper",
    "dijon mustard": "mustard",
    "yellow mustard": "mustard",
    "whole grain mustard": "mustard",
    "apple cider vinegar": "apple",
    "white wine vinegar": "grape",
    "red wine vinegar": "grape",
    "balsamic vinegar": "grape",
    "rice vinegar": "rice",
    "rice wine vinegar": "rice",
    "lemon juice": "lemon",
    "lime juice": "lime",
    "orange juice": "orange",
    "lemon zest": "lemon",
    "lime zest": "lime",
    "orange zest": "orange",
    "coconut milk": "coconut",
    "coconut cream": "coconut",
    "almond milk": "almond",
    "peanut butter": "peanut",
    "almond butter": "almond",
    "tahini": "sesame",
    "mozzarella": "cheese",
    "parmesan": "cheese",
    "cheddar": "cheese",
    "feta": "cheese",
    "gruyere": "cheese",
    "ricotta": "cheese",
    "gouda": "cheese",
    "provolone": "cheese",
    "swiss cheese": "cheese",
    "monterey jack": "cheese",
    "goat cheese": "cheese",
    "blue cheese": "cheese",
    "cream cheese": "cheese",
    "mascarpone": "cheese",
    "cottage cheese": "cheese",
    "chicken breast": "chicken",
    "chicken thighs": "chicken",
    "chicken thigh": "chicken",
    "chicken legs": "chicken",
    "chicken wings": "chicken",
    "ground chicken": "chicken",
    "rotisserie chicken": "chicken",
    "ground beef": "beef",
    "beef steak": "beef",
    "ground turkey": "turkey",
    "ground pork": "pork",
    "pork chops": "pork",
    "pork loin": "pork",
    "pork tenderloin": "pork",
    "bacon": "pork",
    "pancetta": "pork",
    "prosciutto": "pork",
    "italian sausage": "pork",
    "chorizo": "pork",
    "dark chocolate": "cocoa",
    "milk chocolate": "cocoa",
    "chocolate chips": "cocoa",
    "cocoa powder": "cocoa",
    "unsweetened cocoa": "cocoa",
    "vanilla extract": "vanilla",
    "pure vanilla extract": "vanilla",
    "vanilla bean": "vanilla",
    "almond extract": "almond",
    "maple syrup": "maple",
    "corn starch": "corn",
    "cornstarch": "corn",
    "corn meal": "corn",
    "cornmeal": "corn",
    "frozen peas": "pea",
    "frozen corn": "corn",
    "frozen spinach": "spinach",
    "baby spinach": "spinach",
    "romaine lettuce": "lettuce",
    "iceberg lettuce": "lettuce",
    "red onion": "onion",
    "white onion": "onion",
    "yellow onion": "onion",
    "sweet onion": "onion",
    "vidalia onion": "onion",
    "red bell pepper": "bell pepper",
    "green bell pepper": "bell pepper",
    "yellow bell pepper": "bell pepper",
    "russet potato": "potato",
    "yukon gold potato": "potato",
    "sweet potato": "sweet potato",
    "red potato": "potato",
    "fingerling potato": "potato",
    "dried cranberries": "cranberry",
    "dried apricots": "apricot",
    "golden raisins": "grape",
    "raisins": "grape",
    "dried figs": "fig",
    "dates": "date",
    "medjool dates": "date",
    "pine nuts": "pine nut",
    "walnuts": "walnut",
    "pecans": "pecan",
    "cashews": "cashew nut",
    "almonds": "almond",
    "pistachios": "pistachio",
    "macadamia nuts": "macadamia",
    "hazelnuts": "hazelnut",
    "pumpkin seeds": "pumpkin",
    "sunflower seeds": "sunflower",
    "flax seeds": "flax",
    "chia seeds": "chia",
    "sesame seeds": "sesame",
    "poppy seeds": "poppy seed",
    "basmati rice": "rice",
    "jasmine rice": "rice",
    "brown rice": "rice",
    "white rice": "rice",
    "wild rice": "rice",
    "arborio rice": "rice",
    "long grain rice": "rice",
    "short grain rice": "rice",
    # ── Missing mappings found in unmatched analysis (2026-03-27) ──
    # Ingredients that exist in DB under different names
    "cilantro": "coriander",
    "fresh cilantro": "coriander",
    "zucchini": "green zucchini",
    "zucchinis": "green zucchini",
    "bay leaf": "laurel",
    "bay leaves": "laurel",
    "bay": "laurel",
    "scallions": "welsh onion",
    "scallion": "welsh onion",
    "green onions": "welsh onion",
    "green onion": "welsh onion",
    "oatmeal": "oats",
    "rolled oats": "oats",
    "quick oats": "oats",
    "steel cut oats": "oats",
    "cornstarch": "corn",
    "corn starch": "corn",
    "bourbon": "bourbon whisky",
    "beets": "beetroot",
    "beet": "beetroot",
    "red beet": "beetroot",
    # Common plurals not caught by stripping
    # NOTE: "egg" is NOT in our 936 DB — needs to be added via enrich pipeline
    "tomatoes": "tomato",
    "potatoes": "potato",
    "carrots": "carrot",
    "onions": "onion",
    "mushrooms": "mushroom",
    "bananas": "banana",
    "strawberries": "strawberry",
    "peanuts": "peanut",
    "apples": "apple",
    "cloves": "clove",
    "clove garlic": "garlic",
    "cloves garlic": "garlic",
    # NOTE: egg yolks/whites can't be mapped — "egg" not in DB yet
    # Bell pepper variants
    "bell pepper": "pepper",
    "bell peppers": "pepper",
    "green pepper": "pepper",
    "green peppers": "pepper",
    "red pepper": "pepper",
    "red bell pepper": "pepper",
    "green bell pepper": "pepper",
    "yellow bell pepper": "pepper",
    # Protein variants
    "chicken breasts": "chicken",
    "chicken breast": "chicken",
    "chicken broth": "chicken",
    "chicken stock": "chicken",
    "ground beef": "beef",
    "stew meat": "beef",
    "flank steak": "beef",
    "chuck roast": "beef",
    # Walnut already mapped above but confirm cashew -> cashew nut
    "cashew": "cashew nut",
    # ── Composed ingredients (Wave 3) ──
    "mole sauce": "mole",
    "mole paste": "mole",
    "mole negro": "mole",
    "mole poblano": "mole",
    "teriyaki sauce": "teriyaki",
    "teriyaki glaze": "teriyaki",
    "teriyaki marinade": "teriyaki",
    "ponzu sauce": "ponzu",
    "sriracha sauce": "sriracha",
    "gochujang paste": "gochujang",
    "harissa paste": "harissa",
    "harissa sauce": "harissa",
    "chimichurri sauce": "chimichurri",
    "pesto sauce": "pesto",
    "basil pesto": "pesto",
    "tahini paste": "tahini",
    "tahini sauce": "tahini",
    "bbq sauce": "barbecue sauce",
    "barbeque sauce": "barbecue sauce",
    "corn tortillas": "corn tortilla",
    "flour tortillas": "flour tortilla",
    "tortilla chips": "corn tortilla",
    "bread crumb": "breadcrumbs",
    "bread crumbs": "breadcrumbs",
    "panko": "breadcrumbs",
    "panko bread crumbs": "breadcrumbs",
    "italian bread crumbs": "breadcrumbs",
    "dry bread crumbs": "breadcrumbs",
    "plain bread crumbs": "breadcrumbs",
    "egg noodles": "noodles",
    "ramen noodles": "noodles",
    "rice noodles": "noodles",
    "lo mein noodles": "noodles",
    "udon noodles": "noodles",
    "soba noodles": "noodles",
    "angel hair pasta": "pasta",
    "penne pasta": "pasta",
    "rigatoni": "pasta",
    "spaghetti": "pasta",
    "linguine": "pasta",
    "fettuccine": "pasta",
    "elbow macaroni": "pasta",
    "macaroni": "pasta",
    "rotini": "pasta",
    "bow tie pasta": "pasta",
    "farfalle": "pasta",
    "orzo": "pasta",
    "lasagna noodles": "pasta",
    "penne": "pasta",
    "mayo": "mayonnaise",
    "light mayonnaise": "mayonnaise",
    "hellmann's mayonnaise": "mayonnaise",
    "apple sauce": "applesauce",
    "italian herb seasoning": "italian seasoning",
    "cajun spice": "cajun seasoning",
    "creole seasoning": "cajun seasoning",
    "jerk spice": "jerk seasoning",
    "chinese five spice": "five spice",
    "five spice powder": "five spice",
    "garam masala powder": "garam masala",
    "zaatar": "za'atar",
    "za'tar": "za'atar",
}

# Modifiers to strip from NER entities before matching
STRIP_MODIFIERS = re.compile(
    r"\b(fresh|freshly|dried|ground|chopped|minced|diced|sliced|"
    r"shredded|grated|crushed|whole|large|small|medium|thin|thick|"
    r"frozen|canned|cooked|raw|roasted|toasted|smoked|boneless|"
    r"skinless|peeled|seeded|pitted|trimmed|ripe|uncooked|softened|"
    r"melted|packed|sifted|divided|optional|finely|roughly|thinly|"
    r"coarsely|lightly)\b",
    re.I,
)

# Patterns: "X juice" -> X, "X oil" -> try "X oil" then X, etc.
SUFFIX_PATTERNS: list[tuple[re.Pattern, str | None]] = [
    (re.compile(r"^(.+?)\s+juice$", re.I), None),    # "lemon juice" -> "lemon"
    (re.compile(r"^(.+?)\s+zest$", re.I), None),      # "lemon zest" -> "lemon"
    (re.compile(r"^(.+?)\s+powder$", re.I), None),     # "garlic powder" -> "garlic"
    (re.compile(r"^(.+?)\s+extract$", re.I), None),    # "vanilla extract" -> "vanilla"
    (re.compile(r"^(.+?)\s+leaves?$", re.I), None),    # "bay leaves" -> "bay"
    (re.compile(r"^(.+?)\s+seeds?$", re.I), None),     # "sesame seeds" -> "sesame"
    (re.compile(r"^(.+?)\s+flakes?$", re.I), None),    # "chili flakes" -> "chili"
]


# ── Build Canonical Index ────────────────────────────────────────

def build_canonical_index(ingredients: list[dict]) -> tuple[dict[str, str], list[str]]:
    """
    Build a normalized name -> ingredient ID lookup from TasteDNA ingredients.
    Returns (lookup_dict, list_of_canonical_names_for_fuzzy).
    """
    lookup: dict[str, str] = {}

    for ing in ingredients:
        ingr_id = ing["id"]
        name = normalize_name(ing["name"])
        lookup[name] = ingr_id

        # Also index aliases
        for alias in ing.get("aliases", []):
            norm_alias = normalize_name(alias)
            if norm_alias not in lookup:
                lookup[norm_alias] = ingr_id

    # Add synonyms (pointing to the canonical ingredient's ID)
    for syn, canonical in SYNONYMS.items():
        norm_syn = normalize_name(syn)
        norm_canonical = normalize_name(canonical)
        if norm_canonical in lookup and norm_syn not in lookup:
            lookup[norm_syn] = lookup[norm_canonical]

    canonical_names = list(lookup.keys())
    return lookup, canonical_names


# ── Ingredient Matching ──────────────────────────────────────────

def preprocess_entity(entity: str) -> str:
    """Clean a RecipeNLG NER entity for matching."""
    name = normalize_name(entity)
    # Strip modifiers
    name = STRIP_MODIFIERS.sub("", name)
    name = re.sub(r"\s+", " ", name).strip()
    # Remove trailing 's' for simple plurals (but not "ss" like "grass")
    if name.endswith("s") and not name.endswith("ss") and len(name) > 3:
        name = name[:-1]
    return name


def match_entity(
    raw_entity: str,
    lookup: dict[str, str],
    canonical_names: list[str],
    cache: dict[str, str | None],
) -> str | None:
    """
    Match a single NER entity to a TasteDNA ingredient ID.
    Uses 3-tier strategy: exact -> synonym/containment -> fuzzy.
    Results are cached.
    """
    if raw_entity in cache:
        return cache[raw_entity]

    cleaned = preprocess_entity(raw_entity)
    if not cleaned:
        cache[raw_entity] = None
        return None

    # Tier 1: Exact lookup (includes synonyms and aliases)
    if cleaned in lookup:
        cache[raw_entity] = lookup[cleaned]
        return lookup[cleaned]

    # Also try the raw normalized form (before stripping modifiers)
    raw_norm = normalize_name(raw_entity)
    if raw_norm in lookup:
        cache[raw_entity] = lookup[raw_norm]
        return lookup[raw_norm]

    # Check synonym map directly
    if raw_norm in SYNONYMS:
        syn_target = normalize_name(SYNONYMS[raw_norm])
        if syn_target in lookup:
            cache[raw_entity] = lookup[syn_target]
            return lookup[syn_target]
    if cleaned in SYNONYMS:
        syn_target = normalize_name(SYNONYMS[cleaned])
        if syn_target in lookup:
            cache[raw_entity] = lookup[syn_target]
            return lookup[syn_target]

    # Tier 2: Suffix patterns ("X juice" -> X)
    for pattern, _ in SUFFIX_PATTERNS:
        m = pattern.match(cleaned)
        if m:
            base = m.group(1).strip()
            if base in lookup:
                cache[raw_entity] = lookup[base]
                return lookup[base]

    # Tier 2b: Token containment — check if any canonical name is contained in entity or vice versa
    # Only for multi-word entities to avoid false positives
    if " " in cleaned:
        # Check if a canonical name is a substring
        best_match = None
        best_len = 0
        for cname in canonical_names:
            if len(cname) > 2 and cname in cleaned and len(cname) > best_len:
                best_match = cname
                best_len = len(cname)
        if best_match:
            cache[raw_entity] = lookup[best_match]
            return lookup[best_match]

    # Tier 3: Fuzzy matching (rapidfuzz)
    result = process.extractOne(
        cleaned, canonical_names, scorer=fuzz.token_sort_ratio, score_cutoff=88
    )
    if result:
        match_name, _score, _idx = result
        cache[raw_entity] = lookup[match_name]
        return lookup[match_name]

    cache[raw_entity] = None
    return None


# ── Main Pipeline ────────────────────────────────────────────────

def main():
    print("=" * 60)
    print("TasteDNA Recipe Popularity Pipeline")
    print("=" * 60)

    # Check input files
    if not RAW_CSV.exists():
        print(f"\nERROR: RecipeNLG CSV not found at {RAW_CSV}")
        print("Download it from: https://recipenlg.cs.put.poznan.pl/dataset")
        print(f"Place full_dataset.csv at: {RAW_CSV}")
        sys.exit(1)

    if not INGREDIENTS_IN.exists():
        print(f"\nERROR: Ingredients not found at {INGREDIENTS_IN}")
        print("Run merge.py first to generate ingredients.json")
        sys.exit(1)

    # Load TasteDNA ingredients
    print("\n--- Loading TasteDNA Ingredients ---")
    with open(INGREDIENTS_IN) as f:
        ingredients = json.load(f)
    print(f"  Loaded {len(ingredients)} ingredients")

    # Build canonical index
    print("\n--- Building Canonical Name Index ---")
    lookup, canonical_names = build_canonical_index(ingredients)
    print(f"  {len(lookup)} entries in lookup (names + aliases + synonyms)")

    # Build ingredient ID -> name map (for reporting)
    id_to_name: dict[str, str] = {ing["id"]: ing["name"] for ing in ingredients}

    # Process RecipeNLG
    print("\n--- Processing RecipeNLG ---")
    entity_cache: dict[str, str | None] = {}
    ingredient_count: Counter[str] = Counter()  # ingr_id -> recipe count
    cooccurrence: dict[str, Counter[str]] = defaultdict(Counter)  # ingr_id -> {other -> count}
    total_recipes = 0
    matched_recipes = 0
    total_entities = 0
    matched_entities = 0

    # Increase CSV field size limit for large ingredient lists
    csv.field_size_limit(sys.maxsize)

    with open(RAW_CSV, "r", encoding="utf-8", errors="replace") as f:
        reader = csv.DictReader(f)

        for row_num, row in enumerate(reader, 1):
            total_recipes += 1

            # Use NER column (pre-extracted ingredient entities)
            ner_raw = row.get("NER", "[]")
            try:
                ner_entities = json.loads(ner_raw)
            except json.JSONDecodeError:
                continue

            if not isinstance(ner_entities, list):
                continue

            # Match each entity to a TasteDNA ingredient
            matched_ids: set[str] = set()
            for entity in ner_entities:
                if not isinstance(entity, str) or not entity.strip():
                    continue
                total_entities += 1
                ingr_id = match_entity(entity.strip(), lookup, canonical_names, entity_cache)
                if ingr_id:
                    matched_ids.add(ingr_id)
                    matched_entities += 1

            if len(matched_ids) < 2:
                continue
            matched_recipes += 1

            # Update popularity counts
            for iid in matched_ids:
                ingredient_count[iid] += 1

            # Update co-occurrence (all pairs within this recipe)
            ids_list = sorted(matched_ids)
            for i in range(len(ids_list)):
                for j in range(i + 1, len(ids_list)):
                    cooccurrence[ids_list[i]][ids_list[j]] += 1
                    cooccurrence[ids_list[j]][ids_list[i]] += 1

            # Progress report every 250K recipes
            if row_num % 250_000 == 0:
                cache_size = len(entity_cache)
                cache_hit_rate = sum(1 for v in entity_cache.values() if v is not None) / max(cache_size, 1)
                print(f"  Processed {row_num:>10,} recipes | "
                      f"matched: {matched_recipes:>10,} | "
                      f"cache: {cache_size:,} entities ({cache_hit_rate:.0%} hit rate)")

    print(f"\n  Total recipes:    {total_recipes:,}")
    print(f"  Matched recipes:  {matched_recipes:,} ({100 * matched_recipes / max(total_recipes, 1):.1f}%)")
    print(f"  Total entities:   {total_entities:,}")
    print(f"  Matched entities: {matched_entities:,} ({100 * matched_entities / max(total_entities, 1):.1f}%)")
    print(f"  Unique NER terms: {len(entity_cache):,}")
    print(f"  Resolved terms:   {sum(1 for v in entity_cache.values() if v is not None):,}")

    # ── Compute popularity scores ────────────────────────────────

    print("\n--- Computing Popularity Scores ---")
    if not ingredient_count:
        print("  WARNING: No ingredients matched. Check your data.")
        sys.exit(1)

    max_count = max(ingredient_count.values())
    min_count = min(ingredient_count.values()) if ingredient_count else 0

    # Rank by count descending
    ranked = ingredient_count.most_common()
    popularity: dict[str, dict] = {}
    for rank, (ingr_id, count) in enumerate(ranked, 1):
        score = (count - min_count) / (max_count - min_count) if max_count > min_count else 0
        popularity[ingr_id] = {
            "count": count,
            "score": round(score, 4),
            "rank": rank,
        }

    # ── Compute PMI scores ───────────────────────────────────────

    print("\n--- Computing Co-occurrence PMI ---")
    total_recipe_float = float(matched_recipes)

    # P(ingredient) = count / total_recipes
    p_ingr: dict[str, float] = {}
    for ingr_id, count in ingredient_count.items():
        p_ingr[ingr_id] = count / total_recipe_float

    # Compute PMI for all pairs with count >= 10
    MIN_COOCCURRENCE = 10
    pmi_scores: dict[str, dict] = {}
    max_pmi = 0.0
    pair_count = 0

    # Only iterate unique pairs (a < b)
    seen_pairs: set[tuple[str, str]] = set()
    for ingr_a, partners in cooccurrence.items():
        for ingr_b, count in partners.items():
            if count < MIN_COOCCURRENCE:
                continue
            pair_key = (min(ingr_a, ingr_b), max(ingr_a, ingr_b))
            if pair_key in seen_pairs:
                continue
            seen_pairs.add(pair_key)

            p_ab = count / total_recipe_float
            p_a = p_ingr[ingr_a]
            p_b = p_ingr[ingr_b]

            pmi = math.log2(p_ab / (p_a * p_b)) if (p_a * p_b) > 0 else 0
            # Clamp negative PMI (ingredients that avoid each other)
            pmi = max(0.0, pmi)

            if pmi > max_pmi:
                max_pmi = pmi

            pmi_scores[f"{pair_key[0]}||{pair_key[1]}"] = {
                "cooccurrenceCount": count,
                "pmi": round(pmi, 4),
            }
            pair_count += 1

    # Normalize PMI to 0-1
    if max_pmi > 0:
        for entry in pmi_scores.values():
            entry["cooccurrenceScore"] = round(entry["pmi"] / max_pmi, 4)
    else:
        for entry in pmi_scores.values():
            entry["cooccurrenceScore"] = 0.0

    print(f"  Pairs with count >= {MIN_COOCCURRENCE}: {pair_count:,}")
    print(f"  Max PMI: {max_pmi:.4f}")

    # ── Save outputs ─────────────────────────────────────────────

    print("\n--- Saving Output ---")
    PROCESSED.mkdir(exist_ok=True)

    with open(POPULARITY_OUT, "w") as f:
        json.dump(popularity, f, separators=(",", ":"))
    print(f"  {POPULARITY_OUT} ({POPULARITY_OUT.stat().st_size / 1024:.0f} KB)")

    with open(COOCCURRENCE_OUT, "w") as f:
        json.dump(pmi_scores, f, separators=(",", ":"))
    print(f"  {COOCCURRENCE_OUT} ({COOCCURRENCE_OUT.stat().st_size / 1024:.0f} KB)")

    # ── Sanity checks ────────────────────────────────────────────

    print("\n" + "=" * 60)
    print("SANITY CHECKS")
    print("=" * 60)

    # Top-20 most popular ingredients
    print("\nTop 20 Most Popular Ingredients:")
    for rank, (ingr_id, count) in enumerate(ranked[:20], 1):
        name = id_to_name.get(ingr_id, ingr_id)
        print(f"  {rank:2d}. {name:25s} — {count:>8,} recipes")

    # Top-20 co-occurring pairs by PMI
    print("\nTop 20 Co-occurring Pairs (by PMI):")
    top_pmi = sorted(pmi_scores.items(), key=lambda x: x[1]["pmi"], reverse=True)[:20]
    for rank, (pair_key, data) in enumerate(top_pmi, 1):
        id_a, id_b = pair_key.split("||")
        name_a = id_to_name.get(id_a, id_a)
        name_b = id_to_name.get(id_b, id_b)
        print(f"  {rank:2d}. {name_a:20s} + {name_b:20s} — "
              f"PMI={data['pmi']:.3f}, count={data['cooccurrenceCount']:,}")

    # Top-20 co-occurring pairs by raw count
    print("\nTop 20 Co-occurring Pairs (by raw count):")
    top_count = sorted(pmi_scores.items(), key=lambda x: x[1]["cooccurrenceCount"], reverse=True)[:20]
    for rank, (pair_key, data) in enumerate(top_count, 1):
        id_a, id_b = pair_key.split("||")
        name_a = id_to_name.get(id_a, id_a)
        name_b = id_to_name.get(id_b, id_b)
        print(f"  {rank:2d}. {name_a:20s} + {name_b:20s} — "
              f"count={data['cooccurrenceCount']:>8,}, PMI={data['pmi']:.3f}")

    # Ingredients with zero recipe matches
    matched_ingr_ids = set(ingredient_count.keys())
    all_ingr_ids = set(ing["id"] for ing in ingredients)
    unmatched = all_ingr_ids - matched_ingr_ids
    print(f"\nIngredients with 0 recipe matches: {len(unmatched)}/{len(ingredients)}")
    if unmatched:
        sample = sorted(unmatched)[:10]
        for uid in sample:
            print(f"  - {id_to_name.get(uid, uid)}")
        if len(unmatched) > 10:
            print(f"  ... and {len(unmatched) - 10} more")

    print("\n" + "=" * 60)
    print("DONE!")
    print("=" * 60)


if __name__ == "__main__":
    main()
