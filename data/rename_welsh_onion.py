#!/usr/bin/env python3
"""
Rename 'welsh onion' to 'spring onion' in ingredients data
"""

import json
from pathlib import Path

BASE = Path(__file__).parent
INGREDIENTS_PATH = BASE / "processed" / "ingredients.json"

print(f"Loading {INGREDIENTS_PATH}...")
with open(INGREDIENTS_PATH, "r") as f:
    ingredients = json.load(f)

print(f"Loaded {len(ingredients)} ingredients")

# Find and update welsh onion
updated_count = 0
description_updates = 0

for ing in ingredients:
    # Update the main ingredient name
    if ing["name"] == "welsh onion":
        print(f"Found welsh onion: {ing['id']}")
        ing["name"] = "spring onion"
        updated_count += 1

    # Update description if it mentions Welsh Onion
    if "description" in ing and ing["description"]:
        original_desc = ing["description"]
        # Replace both "Welsh Onion" (title case) and "welsh onion" (lowercase)
        new_desc = original_desc.replace("Welsh Onion", "Spring Onion")
        new_desc = new_desc.replace("welsh onion", "spring onion")

        if new_desc != original_desc:
            ing["description"] = new_desc
            description_updates += 1
            print(f"  Updated description in {ing['id']} ({ing['name']})")

print(f"\n✓ Updated {updated_count} ingredient name(s)")
print(f"✓ Updated {description_updates} description(s)")

# Save back
print(f"\nSaving to {INGREDIENTS_PATH}...")
with open(INGREDIENTS_PATH, "w") as f:
    json.dump(ingredients, f, indent=2, ensure_ascii=False)

print("✓ Done!")
