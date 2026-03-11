# TasteDNA — Next Steps

Stages 0–9 (data pipeline, chord diagram, interactions, connection modes, filters, mobile, polish) are complete. Below are the four new feature tracks — all now implemented.

---

## Stage 10: Spoonacular Recipe Integration ✅

**Goal:** Connect ingredient pairings to real recipes via the Spoonacular API (365K+ recipes, free tier: 50 pts/day).

**API key:** Stored in `app/.env.local` as `VITE_SPOONACULAR_API_KEY` (gitignored via `*.local`).

### What was built
- **`src/services/spoonacular.ts`** — API service with typed responses, 15-min in-memory cache, rate-limit error handling. Exports `findByIngredients()` and `getRecipeInfo()`.
- **`src/components/recipes/RecipeCard.tsx`** — Expandable card: thumbnail, title, matched/missing ingredients. On expand: cooking time, servings, cuisines, diet tags, source link.
- **`src/components/recipes/RecipeDrawer.tsx`** — Slide-up drawer (GSAP animated), loading/error/empty states, powered-by footer.
- **IngredientPanel integration** — "Find Recipes" button in header alongside "Deep Dive". Opens RecipeDrawer for the selected ingredient.
- **PairingCard integration** — ChefHat icon button on each pairing card. Searches recipes using both ingredients together.
- **Mobile support** — MobileIngredientSheet has "Find Recipes" button + per-pairing ChefHat buttons. RecipeDrawer overlays the bottom sheet.

---

## Stage 11: Classic Pairings Enrichment ✅

**Goal:** Surface traditional/classic ingredient pairings visually.

### What was built
- **`src/utils/traditionalPairings.ts`** — Curated list of ~40 iconic pairings (tomato+basil, chocolate+coffee, etc.) with scores 0.5–1.0. Exports `getTraditionalScore()` and `isClassicPairing()`.
- **`Pairing.traditionalScore`** — New optional field on the Pairing type. Computed at load time in flavorStore as: `0.4 * overlapScore + 0.3 * normalizedCuisineFreq + 0.3 * curatedScore`.
- **"Classic" badge** — Amber pill badge on PairingCard (desktop) and MobileIngredientSheet (mobile) when `traditionalScore >= 0.7`.

---

## Stage 12: Aroma-Focused Mode ✅

**Goal:** Inspired by Foodpairing.com — a mode filtering to aromatic compounds only (aroma = ~80% of flavor perception).

### What was built
- **`src/utils/aromaCompounds.ts`** — Defines `AROMATIC_PROFILES` Set (19 aromatic keywords vs 6 taste-only). Exports `isAromaticCompound()` and `getAromaticOverlap()` (Jaccard on aromatic compounds only).
- **`ConnectionMode` updated** — Added `'aroma'` to the union type.
- **FilterPanel** — Aroma mode added to MODE_INFO with description explaining the science.
- **ConnectionModeSelector** — Aroma button with Wind icon and lavender (#c084fc) color.
- **ChordDiagram** — Aroma mode renders chords in lavender purple.
- **filterHelpers** — `pairingMatchesMode()` returns true for aroma mode (all pairings shown; visual layer handles emphasis).

---

## Stage 13: Recipe Discovery Panel ✅

**Goal:** Dedicated recipe exploration in the Knowledge Base with ingredient search, filters, and surprise picks.

### What was built
- **`src/components/knowledge/RecipeExplorer.tsx`** — Full recipe discovery component:
  - Autocomplete ingredient search from store data
  - Selected ingredients as removable pills
  - Cuisine and diet filter chips
  - "Search Recipes" button calling Spoonacular API
  - Results grid of RecipeCard components
  - "Surprise Me" button — picks 2 random contrasting ingredients
  - Loading/error/empty states
- **KnowledgeBase integration** — New "Recipes" tab in KB detail view, pre-filled with the current ingredient name.

---

## Summary

| Stage | Feature | Files Created | Files Modified |
|-------|---------|--------------|----------------|
| 10 | Spoonacular API | 3 (service + 2 components) | 2 (IngredientPanel, PairingCard) |
| 10.5 | Mobile Recipes | — | 1 (MobileIngredientSheet) |
| 11 | Classic Pairings | 1 (traditionalPairings.ts) | 4 (types, store, PairingCard, MobileSheet) |
| 12 | Aroma Mode | 1 (aromaCompounds.ts) | 5 (types, filterHelpers, FilterPanel, ModeSelector, ChordDiagram) |
| 13 | Recipe Discovery | 1 (RecipeExplorer.tsx) | 1 (KnowledgeBase) |

**Total: 6 new files, 9 modified files. Build passes cleanly.**
