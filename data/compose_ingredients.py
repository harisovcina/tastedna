#!/usr/bin/env python3
"""
TasteDNA — Composite Ingredient Generator
==========================================
Creates new ingredients by combining the compound profiles of their
component ingredients. E.g. "flour tortilla" = wheat + olive + salt.

The union of component compounds gives a reasonable flavor profile
for simple preparations, condiments, and spice blends.

Outputs:
  - data/processed/new-ingredients-composed.json
  - data/processed/new-compounds-composed.json (if any new compounds)

Usage:
  python compose_ingredients.py
"""

from __future__ import annotations

import json
import re
from collections import defaultdict
from pathlib import Path

BASE = Path(__file__).parent
PROCESSED = BASE / "processed"

# ── Composite ingredient definitions ──
# Format: (name, category, [component_names], description_hint)
# Components are looked up by name in the existing ingredient database.
# The new ingredient gets the UNION of all component compounds.

COMPOSITES = [
    # === Preparations (from basic ingredients) ===
    ("flour tortilla", "bakery",
     ["wheat", "olive", "salt"],
     "Flatbread made from wheat flour, oil, and salt"),

    ("corn tortilla", "bakery",
     ["corn", "salt"],
     "Flatbread made from nixtamalized corn masa"),

    ("breadcrumbs", "bakery",
     ["wheat", "butter", "salt"],
     "Dried and ground bread"),

    ("noodles", "cereal",
     ["wheat", "egg", "salt"],
     "Wheat-and-egg pasta"),

    ("pasta", "cereal",
     ["wheat", "egg", "salt"],
     "Durum wheat pasta, sometimes with egg"),

    ("applesauce", "fruit",
     ["apple", "sugar", "cinnamon"],
     "Cooked and pureed apples"),

    ("pesto", "herb",
     ["basil", "garlic", "pine nut", "olive", "parmesan"],
     "Italian sauce of basil, garlic, pine nuts, and cheese"),

    # === Condiments ===
    ("mayonnaise", "additive",
     ["egg", "olive", "vinegar", "mustard"],
     "Emulsion of oil, egg yolk, and acid"),

    ("salsa", "vegetable",
     ["tomato", "onion", "coriander", "lime", "cayenne"],
     "Fresh Mexican tomato sauce with chili, onion, cilantro"),

    ("ketchup", "additive",
     ["tomato", "vinegar", "sugar", "onion", "clove"],
     "Sweet-tangy tomato condiment"),

    ("barbecue sauce", "additive",
     ["tomato", "vinegar", "sugar", "onion", "garlic", "cayenne", "cumin"],
     "Sweet, smoky, tangy sauce for grilling"),

    ("chimichurri", "herb",
     ["parsley", "oregano", "garlic", "olive", "vinegar", "cayenne"],
     "Argentine herb sauce"),

    ("tahini", "nut",
     ["sesame"],
     "Ground sesame paste"),

    ("guacamole", "vegetable",
     ["avocado", "lime", "onion", "coriander", "cayenne", "tomato"],
     "Mashed avocado dip with lime and cilantro"),

    ("hummus", "legume",
     ["chickpea", "sesame", "garlic", "lemon", "olive"],
     "Chickpea and tahini dip"),

    ("mole", "spice",
     ["cocoa", "cayenne", "cumin", "cinnamon", "clove", "sesame", "onion", "garlic", "tomato"],
     "Complex Mexican sauce with chocolate, chili, and spices"),

    # === Spice blends ===
    ("garam masala", "spice",
     ["cumin", "coriander", "cardamom", "cinnamon", "clove", "pepper", "nutmeg"],
     "North Indian warm spice blend"),

    ("za'atar", "spice",
     ["thyme", "oregano", "sesame", "sumac", "salt"],
     "Middle Eastern herb-spice blend with sumac and sesame"),

    ("italian seasoning", "spice",
     ["oregano", "basil", "thyme", "rosemary", "sage"],
     "Classic Italian dried herb blend"),

    ("cajun seasoning", "spice",
     ["cayenne", "paprika", "garlic", "onion", "oregano", "thyme", "pepper"],
     "Louisiana spice blend"),

    ("five spice", "spice",
     ["star anise", "clove", "cinnamon", "fennel", "pepper"],
     "Chinese five-spice powder"),

    ("ras el hanout", "spice",
     ["cumin", "coriander", "cinnamon", "ginger", "turmeric", "pepper", "clove", "cardamom", "nutmeg"],
     "North African spice blend"),

    ("herbes de provence", "herb",
     ["thyme", "rosemary", "oregano", "basil", "sage", "lavender"],
     "Southern French dried herb blend"),

    ("jerk seasoning", "spice",
     ["allspice", "thyme", "cayenne", "garlic", "onion", "cinnamon", "nutmeg", "pepper"],
     "Caribbean spice blend for jerk cooking"),

    ("dukkah", "spice",
     ["hazelnut", "coriander", "cumin", "sesame", "pepper"],
     "Egyptian nut-and-spice blend"),

    # === Bean varieties (compose from generic + distinctive notes) ===
    ("black beans", "legume",
     ["bean", "pepper"],
     "Earthy, dense black turtle beans"),

    ("pinto beans", "legume",
     ["bean"],
     "Creamy pinto beans, staple of Mexican cuisine"),

    ("kidney beans", "legume",
     ["bean"],
     "Large red kidney beans"),

    # === Beverages ===
    ("ginger ale", "beverage",
     ["ginger", "sugar", "lemon"],
     "Carbonated ginger-flavored soft drink"),

    ("horchata", "beverage",
     ["rice", "cinnamon", "vanilla", "sugar"],
     "Mexican rice milk drink with cinnamon"),

    # === Other ===
    ("tapenade", "vegetable",
     ["olive", "anchovy", "garlic", "lemon"],
     "Provençal olive and caper spread"),

    ("teriyaki", "plant derivative",
     ["soy sauce", "ginger", "garlic", "sugar"],
     "Japanese sweet soy glaze"),

    ("ponzu", "plant derivative",
     ["soy sauce", "yuzu", "vinegar"],
     "Japanese citrus soy sauce"),

    ("harissa", "spice",
     ["cayenne", "garlic", "cumin", "coriander", "caraway"],
     "North African hot chili paste"),

    ("gochujang", "spice",
     ["cayenne", "rice", "soybean", "salt"],
     "Korean fermented chili paste"),

    ("sriracha", "spice",
     ["cayenne", "garlic", "vinegar", "sugar"],
     "Thai-style hot chili sauce"),

    ("tomatillo", "vegetable fruit",
     ["tomato"],
     "Mexican green tomatillo — related to tomato but distinct tart flavor"),

    ("sauerkraut", "vegetable",
     ["white cabbage", "salt"],
     "Fermented cabbage — lactic acid fermentation adds tang"),

    ("kimchi", "vegetable",
     ["napa cabbage", "cayenne", "garlic", "ginger", "green onion"],
     "Korean fermented spicy cabbage"),

    ("raita", "dairy",
     ["yogurt", "cucumber", "cumin", "coriander", "mint"],
     "Indian yogurt condiment"),
]


def main() -> None:
    # Load existing ingredients
    with open(PROCESSED / "ingredients.json") as f:
        ingredients = json.load(f)

    existing_names = {i["name"].lower() for i in ingredients}
    by_name: dict[str, dict] = {}
    for i in ingredients:
        by_name[i["name"].lower()] = i
        for a in i.get("aliases", []):
            by_name[a.lower()] = i

    next_id = max(int(i["id"].split("_")[1]) for i in ingredients) + 1

    print(f"Existing: {len(ingredients)} ingredients")
    print(f"Composites to create: {len(COMPOSITES)}")
    print()

    new_ingredients = []
    skipped = 0
    failed = 0

    for name, category, components, desc in COMPOSITES:
        if name.lower() in existing_names:
            print(f"  SKIP  {name} (already in DB)")
            skipped += 1
            continue

        # Look up each component
        compound_ids: set[str] = set()
        flavor_profile: set[str] = set()
        found_components = []
        missing_components = []

        for comp_name in components:
            comp = by_name.get(comp_name.lower())
            if comp:
                compound_ids.update(comp["compoundIds"])
                flavor_profile.update(comp.get("flavorProfile", []))
                found_components.append(comp["name"])
            else:
                missing_components.append(comp_name)

        if missing_components:
            print(f"  WARN  {name}: missing components {missing_components} (using {len(found_components)} of {len(components)})")

        if not compound_ids:
            print(f"  FAIL  {name}: no compounds from any component")
            failed += 1
            continue

        is_animal = category in ("fish", "seafood", "dairy", "meat")
        has_gluten = any(c in ["wheat", "barley", "rye"] for c in components)
        has_dairy = any(by_name.get(c.lower(), {}).get("category") == "dairy" for c in components)
        has_nut = any(by_name.get(c.lower(), {}).get("category") == "nut" for c in components)
        has_egg = "egg" in components

        ing = {
            "id": f"ingr_{next_id}",
            "name": name,
            "aliases": [],
            "scientificName": None,
            "description": desc,
            "entityId": None,
            "category": category,
            "foodGroup": category,
            "compoundIds": sorted(compound_ids),
            "flavorProfile": sorted(flavor_profile),
            "dietary": {
                "vegan": not is_animal and not has_egg and not has_dairy,
                "vegetarian": not is_animal or category == "dairy",
                "glutenFree": not has_gluten,
                "dairyFree": not has_dairy,
                "nutFree": not has_nut,
                "eggFree": not has_egg,
                "alcoholFree": "alcohol" not in category and "wine" not in name,
                "halal": True,
                "kosher": True,
            },
            "allergens": (
                (["gluten"] if has_gluten else []) +
                (["egg"] if has_egg else []) +
                (["dairy"] if has_dairy else []) +
                (["nut"] if has_nut else [])
            ),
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

        new_ingredients.append(ing)
        next_id += 1
        print(f"  +     {name:25s} = {' + '.join(found_components):50s} -> {len(compound_ids):>4d} compounds")

    # Save
    with open(PROCESSED / "new-ingredients-composed.json", "w") as f:
        json.dump(new_ingredients, f, indent=2)

    print(f"\n{'=' * 50}")
    print(f"Created:  {len(new_ingredients)}")
    print(f"Skipped:  {skipped} (already in DB)")
    print(f"Failed:   {failed}")
    print(f"Saved to: new-ingredients-composed.json")


if __name__ == "__main__":
    main()
