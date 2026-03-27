#!/usr/bin/env python3
"""
TasteDNA — Wave 2 Enrichment: 25 FooDB ingredients + 6 hand-curated
====================================================================
Adds ~31 new ingredients with flavor compounds to the database.

Sources:
  - FooDB (25 ingredients with rich compound data)
  - Academic literature (6 hand-curated: galangal, tonka bean, yuzu, habanero, chipotle, sumac)

Usage:
  python enrich_from_foodb_wave2.py
"""

from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path

BASE = Path(__file__).parent
FOODB_DIR = BASE / "raw" / "foodb" / "foodb_2020_04_07_json"
PROCESSED = BASE / "processed"

# ── FooDB targets: (name, category, [foodb_food_ids]) ──

FOODB_TARGETS = [
    ("bay leaf", "herb", [164]),
    ("cayenne", "spice", [831]),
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
    ("paprika", "spice", [831]),  # Same as cayenne in FooDB (C. frutescens), distinct name
]

# ── Hand-curated: compounds from academic literature ──
# PubChem CIDs for known volatile compounds

HAND_CURATED = [
    {
        "name": "galangal",
        "category": "spice",
        "compounds": {
            # Major aroma compounds from Alpinia galanga
            "7136": ["sweet", "balsam", "cinnamon"],       # ethyl cinnamate
            "2758": ["eucalyptus", "camphor", "minty"],     # 1,8-cineole
            "7793": ["herbaceous", "woody", "warm"],        # borneol
            "31253": ["woody", "herbal"],                   # gamma-cadinene
            "7463": ["balsam", "woody", "camphor"],         # camphene
            "6549": ["citrus", "herbal", "woody"],          # alpha-pinene
            "440917": ["citrus", "balsam", "herbal"],       # beta-pinene
            "7644": ["peppery", "terpene", "woody"],        # myrcene
            "7461": ["floral", "citrus", "sweet"],          # linalool
            "8815": ["green", "floral", "sweet"],           # geraniol
            "637563": ["spicy", "clove", "warm"],           # eugenol
            "7466": ["sweet", "herbal", "camphor"],         # camphor
        },
    },
    {
        "name": "tonka bean",
        "category": "spice",
        "compounds": {
            # Dipteryx odorata — dominated by coumarin
            "323": ["sweet", "vanilla", "hay", "almond"],   # coumarin
            "1183": ["sweet", "vanilla", "creamy"],          # vanillin
            "8468": ["sweet", "almond", "cherry"],           # benzaldehyde
            "7150": ["sweet", "floral", "balsam"],           # ethyl benzoate
            "637563": ["spicy", "clove", "warm"],            # eugenol
            "7461": ["floral", "citrus", "sweet"],           # linalool
            "31211": ["woody", "sweet", "cedar"],            # alpha-copaene
        },
    },
    {
        "name": "yuzu",
        "category": "fruit citrus",
        "compounds": {
            # Citrus junos — distinctive citrus aroma
            "22311": ["citrus", "orange", "fresh"],         # limonene
            "7462": ["citrus", "terpene", "sweet"],         # gamma-terpinene
            "7461": ["floral", "citrus", "sweet"],          # linalool
            "7644": ["balsam", "herbal", "citrus"],         # myrcene
            "6549": ["citrus", "herbal", "woody"],          # alpha-pinene
            "440917": ["citrus", "green", "woody"],         # beta-pinene
            "7463": ["citrus", "woody", "green"],           # alpha-phellandrene
            "28930": ["citrus", "woody"],                   # beta-phellandrene
            "5281553": ["citrus", "woody", "sweet"],        # (E)-beta-farnesene
            "8842": ["green", "citrus", "waxy"],            # decanal
            "31289": ["citrus", "fruity", "green"],         # octanal
        },
    },
    {
        "name": "habanero",
        "category": "spice",
        "compounds": {
            # Capsicum chinense — hot pepper volatiles
            "1548943": ["pungent", "hot", "spicy"],         # capsaicin
            "22311": ["citrus", "orange", "fresh"],         # limonene
            "6616": ["green", "pungent", "pepper"],         # (E)-2-hexenal
            "31289": ["citrus", "fruity", "green"],         # octanal
            "8842": ["green", "citrus", "waxy"],            # decanal
            "7644": ["balsam", "herbal", "citrus"],         # myrcene
            "7461": ["floral", "citrus", "sweet"],          # linalool
            "6549": ["citrus", "herbal", "woody"],          # alpha-pinene
            "7463": ["citrus", "green", "woody"],           # camphene
        },
    },
    {
        "name": "chipotle",
        "category": "spice",
        "compounds": {
            # Smoked jalapeño — smoke + pepper compounds
            "1548943": ["pungent", "hot", "spicy"],         # capsaicin
            "460": ["smoky", "medicinal", "woody"],         # guaiacol
            "7414": ["smoky", "phenolic", "medicinal"],     # 4-methylguaiacol
            "7153": ["smoky", "clove", "spicy"],            # 4-vinylguaiacol
            "7461": ["floral", "citrus", "sweet"],          # linalool
            "22311": ["citrus", "orange", "fresh"],         # limonene
            "637563": ["spicy", "clove", "warm"],           # eugenol
            "7466": ["sweet", "herbal", "camphor"],         # furfural
        },
    },
    {
        "name": "sumac",
        "category": "spice",
        "compounds": {
            # Rhus coriaria — tart, citrusy spice
            "6549": ["citrus", "herbal", "woody"],          # alpha-pinene
            "22311": ["citrus", "orange", "fresh"],         # limonene
            "7644": ["balsam", "herbal", "citrus"],         # myrcene
            "7461": ["floral", "citrus", "sweet"],          # linalool
            "2758": ["eucalyptus", "camphor", "minty"],     # 1,8-cineole
            "440917": ["citrus", "green", "woody"],         # beta-pinene
            "7793": ["herbaceous", "woody", "warm"],        # borneol
            "1140": ["sour", "tart", "fruity"],             # malic acid
        },
    },
]


def load_jsonl(path: Path) -> list[dict]:
    items = []
    with open(path) as f:
        for line in f:
            line = line.strip()
            if line:
                items.append(json.loads(line))
    return items


def main() -> None:
    # ── Load existing data ──
    with open(PROCESSED / "ingredients.json") as f:
        ingredients = json.load(f)
    with open(PROCESSED / "compounds.json") as f:
        compounds = json.load(f)

    existing_names = {i["name"].lower() for i in ingredients}
    existing_compound_ids = {c["id"] for c in compounds}
    next_id = max(int(i["id"].split("_")[1]) for i in ingredients) + 1

    print(f"Existing: {len(ingredients)} ingredients, {len(compounds)} compounds")

    # ── Load FooDB data ──
    print("\nLoading FooDB...")
    foodb_compounds: dict[int, dict] = {}
    with open(FOODB_DIR / "Compound.json") as f:
        for line in f:
            c = json.loads(line.strip())
            foodb_compounds[c["id"]] = c

    flavors: dict[int, dict] = {}
    with open(FOODB_DIR / "Flavor.json") as f:
        for line in f:
            fl = json.loads(line.strip())
            flavors[fl["id"]] = fl

    compound_flavor_map: dict[int, list[str]] = defaultdict(list)
    with open(FOODB_DIR / "CompoundsFlavor.json") as f:
        for line in f:
            cf = json.loads(line.strip())
            if cf["flavor_id"] in flavors:
                compound_flavor_map[cf["compound_id"]].append(flavors[cf["flavor_id"]]["name"])

    # Scan Content.json for target food compounds
    all_target_fids: set[int] = set()
    for _, _, fids in FOODB_TARGETS:
        all_target_fids.update(fids)

    print(f"Scanning Content.json for {len(all_target_fids)} food IDs...")
    food_compound_ids: dict[int, set[int]] = defaultdict(set)
    count = 0
    with open(FOODB_DIR / "Content.json") as f:
        for line in f:
            count += 1
            if count % 2_000_000 == 0:
                print(f"  {count:,}...")
            entry = json.loads(line.strip())
            if entry.get("source_type") != "Compound":
                continue
            fid = entry.get("food_id")
            if fid not in all_target_fids:
                continue
            cid = entry.get("source_id")
            if cid is not None:
                food_compound_ids[fid].add(cid)

    # ── Process FooDB targets ──
    new_ingredients = []
    new_compounds = []
    new_compound_ids: set[str] = set()

    for name, category, foodb_fids in FOODB_TARGETS:
        if name.lower() in existing_names:
            print(f"  SKIP {name} (already in DB)")
            continue

        # Merge flavor compounds from all FooDB entries
        all_cids: set[int] = set()
        for fid in foodb_fids:
            all_cids.update(food_compound_ids.get(fid, set()))

        flavor_cids = [cid for cid in all_cids if cid in compound_flavor_map]
        compound_ids_for_ing: list[str] = []
        flavor_profile: set[str] = set()

        for cid in flavor_cids:
            comp_id = f"foodb_{cid}"
            compound_ids_for_ing.append(comp_id)
            flavor_profile.update(compound_flavor_map.get(cid, []))

            if comp_id not in existing_compound_ids and comp_id not in new_compound_ids:
                new_compound_ids.add(comp_id)
                fc = foodb_compounds.get(cid, {})
                new_compounds.append({
                    "id": comp_id,
                    "name": fc.get("name", f"Compound {cid}"),
                    "flavorProfile": compound_flavor_map.get(cid, []),
                })

        ing = _make_ingredient(f"ingr_{next_id}", name, category, compound_ids_for_ing, sorted(flavor_profile))
        next_id += 1
        new_ingredients.append(ing)
        print(f"  + {name:25s} {len(compound_ids_for_ing):>4d} compounds, {len(flavor_profile):>3d} flavors")

    # ── Process hand-curated targets ──
    print("\nHand-curated ingredients:")
    for entry in HAND_CURATED:
        name = entry["name"]
        if name.lower() in existing_names:
            print(f"  SKIP {name} (already in DB)")
            continue

        compound_ids_for_ing: list[str] = []
        flavor_profile: set[str] = set()

        for pubchem_id, flavs in entry["compounds"].items():
            # Use PubChem ID directly (matches FlavorDB convention)
            compound_ids_for_ing.append(pubchem_id)
            flavor_profile.update(flavs)

            if pubchem_id not in existing_compound_ids and pubchem_id not in new_compound_ids:
                new_compound_ids.add(pubchem_id)
                new_compounds.append({
                    "id": pubchem_id,
                    "name": f"PubChem_{pubchem_id}",
                    "flavorProfile": flavs,
                })

        ing = _make_ingredient(f"ingr_{next_id}", name, entry["category"], compound_ids_for_ing, sorted(flavor_profile))
        next_id += 1
        new_ingredients.append(ing)
        print(f"  + {name:25s} {len(compound_ids_for_ing):>4d} compounds, {len(flavor_profile):>3d} flavors")

    # ── Save ──
    with open(PROCESSED / "new-ingredients-wave2.json", "w") as f:
        json.dump(new_ingredients, f, indent=2)
    with open(PROCESSED / "new-compounds-wave2.json", "w") as f:
        json.dump(new_compounds, f, indent=2)

    print(f"\n{'=' * 50}")
    print(f"New ingredients: {len(new_ingredients)}")
    print(f"New compounds:   {len(new_compounds)}")
    print(f"Saved to new-ingredients-wave2.json / new-compounds-wave2.json")


def _make_ingredient(
    ing_id: str, name: str, category: str,
    compound_ids: list[str], flavor_profile: list[str],
) -> dict:
    is_animal = category in ("fish", "seafood", "dairy", "meat")
    return {
        "id": ing_id,
        "name": name,
        "aliases": [],
        "scientificName": None,
        "description": "",
        "entityId": None,
        "category": category,
        "foodGroup": category,
        "compoundIds": compound_ids,
        "flavorProfile": flavor_profile,
        "dietary": {
            "vegan": not is_animal,
            "vegetarian": category not in ("fish", "seafood", "meat"),
            "glutenFree": category not in ("cereal",),
            "dairyFree": category != "dairy",
            "nutFree": category != "nut",
            "eggFree": name != "egg",
            "alcoholFree": "alcohol" not in category and "wine" not in name,
            "halal": True,
            "kosher": True,
        },
        "allergens": (["egg"] if name == "egg" else
                      ["gluten"] if category == "cereal" else []),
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


if __name__ == "__main__":
    main()
