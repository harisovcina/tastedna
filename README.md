# TasteDNA

**Interactive flavor compound network explorer.** Discover how ingredients connect through shared aromatic molecules, find complementary pairings backed by food science, and chat with an AI flavor assistant — all in one visual tool.

Built on [FlavorDB](https://cosylab.iiitd.edu.in/flavordb/) and [FlavorNet](https://www.nature.com/articles/srep00196) scientific datasets.

---

## Features

- **Chord Diagram** — D3-powered interactive visualization of ingredient relationships, filterable by taste profile, cuisine, dietary restrictions, and connection mode (harmony / contrast / bridge / aroma)
- **Ingredient Panel** — Detailed view of compounds, pairings, flavor profiles, cuisines, and cluster traits
- **Flavor Lab** — Multi-ingredient comparison with a force-directed graph
- **Knowledge Base** — Explore flavor clusters, cuisines, compounds, pairings, and classic combinations
- **AI Chat** — Claude-powered flavor assistant that can look up ingredients, find pairings, compare flavors, and answer food science questions
- **Mobile Layout** — Responsive bottom-sheet UI with touch-optimized interactions

## Tech Stack

| Layer | Tools |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4 |
| State | Zustand |
| Visualization | D3.js |
| Animation | GSAP |
| Backend | Express 5, TypeScript |
| AI | Claude (Anthropic SDK) |
| Data pipeline | Python 3 |

---

## Quick Start

### Prerequisites

- **Node.js 18+** and **npm**
- **Python 3.8+** (only if regenerating data from raw sources)
- **Anthropic API key** (for AI chat — optional, everything else works without it)

### 1. Clone & install

```bash
git clone https://github.com/harisovcina/tastedna.git
cd tastedna
npm run install:all
```

This installs dependencies for both the frontend (`app/`) and the backend (`server/`).

### 2. Set up data

The repo ships with pre-processed data in `app/public/data/`. Most files are tracked in git, but **`pairings.json` (84 MB) is gitignored** because it exceeds GitHub's file size limit.

After cloning you'll have:

| File | Tracked | Size | Description |
|---|---|---|---|
| `ingredients.json` | Yes | ~1.2 MB | ~938 ingredients with enrichments |
| `compounds.json` | Yes | ~269 KB | ~1,788 flavor compounds |
| `pairings-frontend.json` | Yes | ~5.5 MB | Top ~10K pairings (curated subset) |
| `pairings.json` | **No** | ~84 MB | Full ~217K pairings (gitignored) |

The app loads `pairings.json` at runtime. You have two options:

#### Option A — Use the curated subset (recommended)

```bash
cp app/public/data/pairings-frontend.json app/public/data/pairings.json
```

This gives you ~10K high-quality pairings — enough for a fully functional app.

#### Option B — Regenerate from raw sources

See [Data Pipeline](#data-pipeline) below.

### 3. Configure environment

**AI Chat (optional):**

```bash
cp server/.env.example server/.env
```

Edit `server/.env` and add your Anthropic API key:

```
ANTHROPIC_API_KEY=sk-ant-your-key-here
```

Get an API key at [console.anthropic.com](https://console.anthropic.com). The app works without it — the AI chat button just won't have a working backend.

### 4. Run

```bash
npm run dev
```

This starts both servers concurrently:
- **Frontend** → http://localhost:3000
- **API server** → http://localhost:3001 (proxied through Vite)

You can also run them separately:

```bash
npm run dev:app      # Frontend only
npm run dev:server   # API server only
```

---

## Data Pipeline

The raw data lives in `data/raw/` (gitignored) and is processed by Python scripts into the JSON files the frontend consumes. Only needed if you want to regenerate or modify the data.

### Raw data sources

Place these in `data/raw/`:

```
data/raw/
├── flavordb/
│   ├── flavordb.csv      # Ingredients: entity IDs, names, categories, compound lists
│   └── molecules.csv     # Compounds: PubChem IDs, names, flavor profiles
└── flavornet/
    └── flavornet.db      # SQLite DB: recipes, cuisines, ingredient similarities
```

- **FlavorDB** — Download from [cosylab.iiitd.edu.in/flavordb](https://cosylab.iiitd.edu.in/flavordb/)
- **FlavorNet** — SQLite database from the [FlavorNet project](https://github.com/Lamoom/FlavorNet) (use their `seed.py` to build it)

### Python dependencies

```bash
pip install rapidfuzz numpy scipy scikit-learn
```

### Running the pipeline

```bash
cd data

# 1. Merge FlavorDB + FlavorNet → ingredients.json, compounds.json, pairings.json
python3 merge.py

# 2. Enrich with dietary flags, allergens, descriptions, etc.
python3 enrich.py

# 3. Cluster ingredients for chord diagram layout
python3 cluster.py

# 4. (Optional) Generate 30-ingredient sample for development
python3 sample.py
```

After running the pipeline, processed files are automatically copied to `app/public/data/`.

---

## Project Structure

```
tastedna/
├── app/                    # React frontend
│   ├── public/data/        # Flavor data (served statically)
│   ├── public/images/      # Ingredient thumbnails
│   └── src/
│       ├── components/
│       │   ├── chord/      # D3 chord diagram
│       │   ├── chat/       # AI chat panel
│       │   ├── comparison/ # Flavor Lab
│       │   ├── filters/    # Filter panel + connection modes
│       │   ├── knowledge/  # Knowledge Base tabs
│       │   ├── mobile/     # Mobile layout + sheets
│       │   ├── panel/      # Ingredient detail panel
│       │   └── ui/         # Shared UI primitives
│       ├── services/       # API clients
│       ├── store/          # Zustand stores
│       ├── types/          # TypeScript types
│       └── utils/          # Helpers
├── server/                 # Express API server
│   └── src/
│       ├── ai/             # Claude integration + tools
│       ├── data/           # Flavor data loader + queries
│       ├── middleware/      # CORS, rate limiting
│       └── routes/         # Chat endpoint
├── data/                   # Data pipeline
│   ├── merge.py            # Step 1: Merge sources
│   ├── enrich.py           # Step 2: Enrich ingredients
│   ├── cluster.py          # Step 3: Cluster for visualization
│   └── sample.py           # Step 4: Dev sample
└── package.json            # Root: runs app + server concurrently
```

## How Pairing Scores Work

```
score = 0.4 × compound_overlap + 0.3 × cuisine_cooccurrence + 0.3 × curated_traditional
```

- **Compound overlap** — Jaccard similarity of shared flavor molecules
- **Cuisine co-occurrence** — How often ingredients appear together across world cuisines
- **Traditional score** — Curated classic pairing ratings

Connection modes:
- **Harmony** — High compound overlap (similar flavor profiles)
- **Contrast** — Low overlap but high culinary co-occurrence (complementary)
- **Bridge** — Ingredients that connect two otherwise unrelated ingredients
- **Aroma** — Focus on aromatic compounds (19 profiles vs 6 basic tastes)

## Troubleshooting

| Problem | Solution |
|---|---|
| Blank chord diagram / no data | Ensure `app/public/data/pairings.json` exists — see [Set Up Data](#2-set-up-data) |
| AI chat not responding | Check `server/.env` has a valid `ANTHROPIC_API_KEY` and server is running on port 3001 |
| `merge.py` fails | Install Python deps: `pip install rapidfuzz numpy scipy scikit-learn` |
| `merge.py` can't find raw files | Ensure `data/raw/flavordb/` and `data/raw/flavornet/` exist |
| Port 3000 in use | Kill the other process or change port in `app/vite.config.ts` |

## License

MIT
