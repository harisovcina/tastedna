import express from 'express';
import { corsMiddleware } from './middleware/cors.js';
import { loadDatabase } from './data/loader.js';
import { createChatRouter } from './routes/chat.js';
import { createPairingsRouter } from './routes/pairings.js';
import { createGenerateTitleRouter } from './routes/generateTitle.js';

const PORT = parseInt(process.env.PORT || '3001', 10);

const app = express();
app.use(corsMiddleware);
app.use(express.json());

// Load flavor data into memory
console.log('[server] Loading flavor database...');
const db = loadDatabase();

// Routes
app.use('/api', createChatRouter(db));
app.use('/api', createPairingsRouter(db));
app.use('/api', createGenerateTitleRouter());

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, ingredients: db.ingredients.length, compounds: db.compounds.length, pairings: db.pairings.length });
});

app.listen(PORT, () => {
  console.log(`[server] TasteDNA API running on http://localhost:${PORT}`);
});
