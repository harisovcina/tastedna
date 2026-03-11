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
| Data pipeline | Python (merge, enrich, cluster) |

## Data

~2,500 ingredients, ~2,800 flavor compounds, millions of pairings.

The data pipeline lives in `/data` and combines two sources:

1. **FlavorDB** — Flavor compounds and their sensory profiles per ingredient
2. **FlavorNet** — Cuisine co-occurrence frequencies from recipe corpora

Pipeline scripts:

```
data/
├── merge.py      # Combine FlavorDB + FlavorNet → ingredients, compounds, pairings
├── enrich.py     # Add nutrition, dietary flags, allergens, descriptions, substitutes
├── cluster.py    # Spectral clustering for flavor genome grouping
└── sample.py     # Create smaller dev datasets
```

Processed output is copied to `app/public/data/` for the frontend.

## Getting Started

### Prerequisites

- Node.js 18+
- npm

### Setup

```bash
# Clone
git clone https://github.com/harisovcina/tastedna.git
cd tastedna/app

# Install dependencies
npm install

# Environment variables
cp .env.example .env.local
# Add your Spoonacular API key:
# VITE_SPOONACULAR_API_KEY=your_key_here
```

Get a free Spoonacular key at [spoonacular.com/food-api](https://spoonacular.com/food-api). The app works without it — recipe search will just be unavailable.

### Run

```bash
npm run dev       # Dev server on http://localhost:3000
npm run build     # Production build
npm run preview   # Preview production build
```

## Project Structure

```
app/src/
├── components/
│   ├── chord/          # Chord diagram (D3 SVG)
│   ├── comparison/     # Selection dock + Flavor Lab modal
│   ├── filters/        # Filter panel, connection modes
│   ├── kb/             # Knowledge Base tabs
│   ├── mobile/         # Mobile layout + sheets
│   ├── panel/          # Ingredient detail panel
│   ├── recipes/        # Recipe cards + drawer
│   └── ui/             # Search bar, logo, onboarding
├── hooks/              # useIngredientDetails, useBreakpoint, useScrollReveal
├── services/           # Spoonacular API client (cached, typed)
├── store/              # Zustand store (ingredients, filters, comparison)
├── types/              # TypeScript data model
└── utils/              # Colors, food groups, flavors, filters, slugify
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

## License

MIT
