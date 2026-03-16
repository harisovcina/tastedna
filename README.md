# TasteDNA

**Interactive flavor compound network explorer.** Discover how ingredients connect through shared aromatic molecules, find complementary pairings backed by food science, and explore recipes — all in one visual tool.

Built on [FlavorDB](https://cosylab.iiitd.edu.in/flavordb/) (scientific compound data) and [FlavorNet](https://www.nature.com/articles/srep00196) (culinary pairing research).

---

## Features

- **Chord Diagram** — D3-powered interactive visualization of ingredient relationships, filterable by taste profile, cuisine, dietary restrictions, and connection mode (harmony / contrast / bridge / aroma)
- **Ingredient Panel** — Detailed view of compounds, complementary & contrasting pairings, flavor profile distribution, cuisines, and cluster traits
- **Flavor Lab** — Select multiple ingredients into a comparison dock, then open an interactive force-directed graph alongside recipe search. Explore ingredient chips in recipes to expand the graph in real time
- **Knowledge Base** — Multi-tab explorer covering Flavor Genome (clusters), Cuisine Atlas, Compound Library, Pairing Network, Recipe Explorer, and Classic Pairings
- **Recipe Integration** — Search recipes by ingredients via Spoonacular API with matched/missed ingredient breakdowns
- **Mobile Layout** — Responsive bottom-sheet UI with touch-optimized interactions
- **Onboarding** — First-time walkthrough introducing core concepts

## Tech Stack

| Layer | Tools |
|---|---|
| Framework | React 19, TypeScript 5.9, Vite 7.3 |
| State | Zustand 5.0 |
| Visualization | D3.js 7.9 |
| Animation | GSAP 3.14 |
| Styling | Tailwind CSS 4.2 |
| Routing | React Router 7 |
| Icons | Lucide React |
| Data pipeline | Python 3 (merge, enrich, cluster) |

---

## Getting Started

### Prerequisites

- **Node.js** 18+ and **npm**
- **Python 3.8+** (only needed if regenerating data from raw sources)

### 1. Clone & Install

```bash
git clone https://github.com/harisovcina/tastedna.git
cd tastedna/app
npm install
```

### 2. Set Up Data

The repo ships with pre-processed data files in `app/public/data/` that the frontend loads at runtime. Most files are tracked in git, but **`pairings.json` (84 MB) is gitignored** because it exceeds GitHub's file size limit.

After cloning you'll have:

| File | Tracked | Size | Description |
|---|---|---|---|
| `ingredients.json` | Yes | 1.2 MB | All ~936 ingredients with enrichments |
| `compounds.json` | Yes | 269 KB | ~2,200 flavor compounds |
| `pairings-frontend.json` | Yes | 5.5 MB | Top ~10K pairings (curated subset) |
| `pairings.json` | **No** | 84 MB | Full ~217K pairings (gitignored) |
| `sample-*.json` | Yes | ~940 KB | 30-ingredient dev dataset |

The app's data loader (`src/utils/dataLoader.ts`) fetches `/data/pairings.json`. You have two options:

#### Option A — Use the curated subset (quickest)

Copy the frontend-optimized pairings file so the app can find it:

```bash
cp public/data/pairings-frontend.json public/data/pairings.json
```

This gives you ~10K high-quality pairings — enough for a fully functional app. The full dataset just adds more lower-scored pairings.

#### Option B — Generate the full dataset from raw sources

See [Data Pipeline](#data-pipeline) below. This produces the complete 84 MB `pairings.json` with all ~217K pairings.

### 3. Environment Variables (Optional)

Create `app/.env.local` for the Spoonacular recipe API:

```bash
# Inside the app/ directory
echo "VITE_SPOONACULAR_API_KEY=your_key_here" > .env.local
```

Get a free key at [spoonacular.com/food-api](https://spoonacular.com/food-api) (50 requests/day on the free tier). The app works without it — recipe search will just be unavailable.

### 4. Run

```bash
npm run dev       # Dev server → http://localhost:3000
npm run build     # Production build → dist/
npm run preview   # Preview production build
npm run lint      # ESLint check
```

---

## Data Pipeline

The raw data lives in `data/raw/` (gitignored) and is processed by four Python scripts into the JSON files the frontend consumes. You only need this if you want to regenerate or modify the data.

### Raw Data Sources

You need two datasets placed in `data/raw/`:

```
data/raw/
├── flavordb/
│   ├── flavordb.csv      # Ingredients: entity IDs, names, categories, compound lists
│   └── molecules.csv     # Compounds: PubChem IDs, names, flavor profiles
└── flavornet/
    └── flavornet.db      # SQLite DB: recipes, cuisines, ingredient similarities
```

**FlavorDB** — Download from [cosylab.iiitd.edu.in/flavordb](https://cosylab.iiitd.edu.in/flavordb/). You need the `flavordb.csv` (ingredient list with compound mappings) and `molecules.csv` (compound flavor profiles). Alternatively, clone [the FlavorDB GitHub repo](https://github.com/cosylabiiit/flavordb) if available.

**FlavorNet** — A SQLite database built from the FlavorNet research dataset. The DB contains tables: `cuisines`, `ingredients`, `flavor_compounds`, `recipes`, `recipe_ingredients`, `ingredient_similarities`, `ingr_sims_in_cuisines`. You can build it from the [FlavorNet project](https://github.com/Lamoom/FlavorNet) using their `seed.py` script, or obtain the pre-built `flavornet.db`.

### Python Dependencies

```bash
pip install rapidfuzz numpy scipy scikit-learn
```

| Package | Used by | Purpose |
|---|---|---|
| `rapidfuzz` | `merge.py` | Fuzzy string matching between FlavorDB and FlavorNet ingredient names |
| `numpy` | `merge.py`, `cluster.py` | Numerical arrays for similarity matrices |
| `scipy` | `cluster.py` | Hierarchical clustering (Ward's method) |
| `scikit-learn` | `cluster.py` | Distance matrix computation |

### Running the Pipeline

Run from the `data/` directory, **in order**:

```bash
cd data

# Step 1: Merge FlavorDB + FlavorNet → ingredients.json, compounds.json, pairings.json
python3 merge.py

# Step 2: Enrich ingredients with dietary flags, allergens, descriptions, etc.
python3 enrich.py

# Step 3: Cluster ingredients for chord diagram layout (assigns positions + cluster IDs)
python3 cluster.py

# Step 4 (optional): Generate 30-ingredient sample dataset for development
python3 sample.py
```

**What each script produces:**

| Script | Input | Output | Notes |
|---|---|---|---|
| `merge.py` | `raw/flavordb/*.csv`, `raw/flavornet/flavornet.db` | `processed/ingredients.json`, `processed/compounds.json`, `processed/pairings.json` | Fuzzy-matches ingredients across sources (85% threshold), computes Jaccard similarity |
| `enrich.py` | `processed/ingredients.json`, `processed/compounds.json`, `processed/pairings.json` | Enriched `processed/ingredients.json` + copies to `app/public/data/` | Adds dietary, allergens, seasons, descriptions, substitutes |
| `cluster.py` | `processed/ingredients.json`, `processed/compounds.json` | Updated `processed/ingredients.json` with `chordPosition`, `clusterId`, `clusterLabel` | Ward hierarchical clustering → 12 groups |
| `sample.py` | `processed/*.json` | `processed/sample-*.json` | 30 hand-picked ingredients for dev/testing |

After running the pipeline, the processed files are automatically copied to `app/public/data/`.

### Generating `pairings-frontend.json`

The frontend-optimized pairings file contains only the top ~10K pairings (filtered by overlap score). It is produced by `enrich.py` and is small enough to be tracked in git.

---

## Ingredient Images (Optional)

Ingredient thumbnail images (200x200 WebP) can be downloaded from the FlavorDB CDN:

```bash
cd app
npx tsx scripts/download-images.ts
```

This script:
1. Reads `data/raw/flavordb/flavordb.csv` for entity IDs
2. Downloads images from `cosylab.iiitd.edu.in/flavordb2/static/entities_images/`
3. Resizes to 200x200 and converts to WebP using `sharp`
4. Saves to `app/public/images/ingredients/`

Requires the raw FlavorDB CSV and the `sharp` package (already in devDependencies). Falls back to colored placeholder circles based on ingredient category if images are missing.

---

## Project Structure

```
tastedna/
├── data/
│   ├── merge.py              # Step 1: Merge FlavorDB + FlavorNet
│   ├── enrich.py             # Step 2: Enrich ingredients
│   ├── cluster.py            # Step 3: Cluster for visualization
│   ├── sample.py             # Step 4: Dev sample dataset
│   ├── raw/                  # Source datasets (gitignored)
│   │   ├── flavordb/         # FlavorDB CSVs
│   │   └── flavornet/        # FlavorNet SQLite DB
│   └── processed/            # Pipeline output JSONs
│       ├── ingredients.json
│       ├── compounds.json
│       ├── pairings.json     # Full (84 MB, gitignored)
│       ├── pairings-frontend.json
│       └── sample-*.json
│
└── app/
    ├── public/data/           # Frontend data (served statically)
    ├── public/images/         # Ingredient thumbnails
    ├── scripts/               # Image download script
    └── src/
        ├── components/
        │   ├── chord/         # D3 chord diagram
        │   ├── comparison/    # Selection dock + Flavor Lab
        │   ├── filters/       # Filter panel, connection modes
        │   ├── knowledge/     # Knowledge Base tabs
        │   ├── mobile/        # Mobile layout + sheets
        │   ├── panel/         # Ingredient detail panel
        │   ├── recipes/       # Recipe cards + drawer
        │   └── ui/            # Search bar, logo, onboarding
        ├── hooks/             # useIngredientDetails, useBreakpoint, useScrollReveal
        ├── services/          # Spoonacular API client (cached, typed)
        ├── store/             # Zustand store
        ├── types/             # TypeScript data model
        └── utils/             # Colors, food groups, flavors, filters, slugify
```

## How Pairing Scores Work

Each pairing score is a weighted composite:

```
score = 0.4 × compound_overlap + 0.3 × cuisine_cooccurrence + 0.3 × curated_traditional
```

- **Compound overlap** — Jaccard similarity of shared flavor molecules
- **Cuisine co-occurrence** — How often ingredients appear together across world cuisines
- **Traditional score** — Curated classic pairing ratings (tomato + basil, chocolate + coffee, etc.)

Connection modes filter pairings by type:
- **Harmony** — High compound overlap (similar flavor profiles)
- **Contrast** — Low overlap but high culinary co-occurrence (complementary)
- **Bridge** — Ingredients that connect two otherwise unrelated ingredients
- **Aroma** — Focus on aromatic compounds (19 profiles vs 6 basic tastes)

## Troubleshooting

| Problem | Solution |
|---|---|
| Blank chord diagram / no data | Check that `app/public/data/pairings.json` exists. See [Set Up Data](#2-set-up-data). |
| Recipe search doesn't work | Add a Spoonacular API key to `app/.env.local`. Free tier: 50 req/day. |
| `merge.py` fails with `ModuleNotFoundError` | Install Python deps: `pip install rapidfuzz numpy scipy scikit-learn` |
| `merge.py` can't find raw files | Ensure `data/raw/flavordb/` and `data/raw/flavornet/` exist with the source data. |
| Images missing | Run `npx tsx scripts/download-images.ts` from `app/`. Needs `data/raw/flavordb/flavordb.csv`. |
| Port 3000 in use | Kill the other process or change the port in `app/vite.config.ts`. |

## License

MIT
