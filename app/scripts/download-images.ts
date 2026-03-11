import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'csv-parse/sync';
import sharp from 'sharp';

// ── Config ────────────────────────────────────────────────
const CONCURRENCY = 8;
const SIZE = 200;
const QUALITY = 80;
const FLAVORDB_CDN = 'https://cosylab.iiitd.edu.in/flavordb2/static/entities_images';
const OUT_DIR = path.resolve(import.meta.dirname, '../public/images/ingredients');
const CSV_PATH = path.resolve(import.meta.dirname, '../../data/raw/flavordb/flavordb.csv');
const JSON_PATH = path.resolve(import.meta.dirname, '../public/data/ingredients.json');

// ── Category → color (for fallback placeholders) ──
const CATEGORY_COLORS: Record<string, string> = {
  fruit: '#e07a5f', berry: '#e07a5f', 'fruit citrus': '#e07a5f', 'fruit-berry': '#e07a5f', 'fruit essence': '#e07a5f',
  vegetable: '#81b29a', cabbage: '#81b29a', 'vegetable tuber': '#81b29a', 'vegetable root': '#81b29a', 'vegetable fruit': '#81b29a', 'vegetable stem': '#81b29a', gourd: '#81b29a',
  herb: '#2a9d8f',
  spice: '#e76f51',
  'essential oil': '#c084fc', flower: '#c084fc',
  nut: '#bc6c25', legume: '#bc6c25', seed: '#bc6c25',
  cereal: '#f2cc8f', maize: '#f2cc8f', bakery: '#f2cc8f',
  dairy: '#dda15e',
  meat: '#a44a3f',
  seafood: '#264653', fish: '#264653',
  beverage: '#3d405b', 'beverage alcoholic': '#3d405b', 'beverage caffeinated': '#3d405b',
  plant: '#606c38', 'plant derivative': '#606c38', fungus: '#606c38', additive: '#606c38', dish: '#606c38',
};

// ── Types ────────────────────────────────────────────────
interface Ingredient {
  id: string;
  name: string;
  category: string;
}

// ── Helpers ──────────────────────────────────────────────
function toSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-');
}

function generatePlaceholder(name: string, category: string): Buffer {
  const color = CATEGORY_COLORS[category] ?? '#606c38';
  const letter = (name[0] ?? '?').toUpperCase();
  const svg = `<svg width="${SIZE}" height="${SIZE}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${SIZE}" height="${SIZE}" fill="${color}"/>
    <text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle"
          font-family="Arial,Helvetica,sans-serif" font-size="80" font-weight="bold"
          fill="white" opacity="0.85">${letter}</text>
  </svg>`;
  return Buffer.from(svg);
}

// Build name → entity_id mapping from FlavorDB CSV
function buildEntityIdMap(): Map<string, number> {
  const csvData = fs.readFileSync(CSV_PATH, 'utf-8');
  const rows = parse(csvData, { columns: true, skip_empty_lines: true });
  const map = new Map<string, number>();
  for (const row of rows) {
    const name = (row['alias'] as string).trim().toLowerCase();
    const entityId = parseInt(row['entity id'] as string, 10);
    if (!isNaN(entityId)) {
      map.set(name, entityId);
    }
  }
  return map;
}

async function downloadFromFlavorDB(entityId: number, outPath: string): Promise<boolean> {
  const url = `${FLAVORDB_CDN}/${entityId}.jpg`;
  try {
    const res = await fetch(url);
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    // Validate it's a real image (not tiny placeholder)
    if (buf.length < 1000) return false;

    await sharp(buf)
      .resize(SIZE, SIZE, { fit: 'cover' })
      .webp({ quality: QUALITY })
      .toFile(outPath);
    return true;
  } catch {
    return false;
  }
}

// ── Concurrency limiter ──────────────────────────────────
async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<void>,
): Promise<void> {
  let i = 0;
  const next = async (): Promise<void> => {
    const idx = i++;
    if (idx >= items.length) return;
    await fn(items[idx], idx);
    await next();
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => next()));
}

// ── Main ─────────────────────────────────────────────────
async function main() {
  const raw = fs.readFileSync(JSON_PATH, 'utf-8');
  const ingredients: Ingredient[] = JSON.parse(raw);
  const entityMap = buildEntityIdMap();

  fs.mkdirSync(OUT_DIR, { recursive: true });

  let downloaded = 0;
  let fallback = 0;
  const total = ingredients.length;

  // Delete existing placeholder images (< 1KB) to force re-download
  const forceRedownload = process.argv.includes('--force');
  if (forceRedownload) {
    console.log('Force mode: removing existing small placeholder images...');
    const files = fs.readdirSync(OUT_DIR);
    let removed = 0;
    for (const file of files) {
      const fp = path.join(OUT_DIR, file);
      const stat = fs.statSync(fp);
      if (stat.size < 1000) {
        fs.unlinkSync(fp);
        removed++;
      }
    }
    console.log(`Removed ${removed} placeholder images.\n`);
  }

  await runWithConcurrency(ingredients, CONCURRENCY, async (ing, idx) => {
    const slug = toSlug(ing.name);
    const outPath = path.join(OUT_DIR, `${slug}.webp`);

    // Skip if already exists and is a real image (> 1KB)
    if (fs.existsSync(outPath)) {
      const stat = fs.statSync(outPath);
      if (stat.size > 1000) {
        if ((idx + 1) % 100 === 0 || idx + 1 === total) {
          console.log(`[${idx + 1}/${total}] skipped (real image exists): ${slug}`);
        }
        return;
      }
    }

    // Try FlavorDB
    const entityId = entityMap.get(ing.name.toLowerCase().trim());
    let success = false;

    if (entityId) {
      success = await downloadFromFlavorDB(entityId, outPath);
    }

    if (success) {
      downloaded++;
    } else {
      // Fallback placeholder
      const svgBuf = generatePlaceholder(ing.name, ing.category);
      await sharp(svgBuf)
        .resize(SIZE, SIZE)
        .webp({ quality: QUALITY })
        .toFile(outPath);
      fallback++;
    }

    if ((idx + 1) % 50 === 0 || idx + 1 === total) {
      console.log(`[${idx + 1}/${total}] ${success ? 'downloaded' : 'FALLBACK'}: ${slug} ${entityId ? `(entity ${entityId})` : '(no entity id)'}`);
    }
  });

  console.log('\n── Summary ──');
  console.log(`Total:      ${total}`);
  console.log(`Downloaded: ${downloaded}`);
  console.log(`Fallback:   ${fallback}`);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
