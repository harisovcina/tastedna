import express from 'express';
import cookieParser from 'cookie-parser';
import { corsMiddleware } from './middleware/cors.js';
import { loadDatabase } from './data/loader.js';
import { createChatRouter } from './routes/chat.js';
import { createPairingsRouter } from './routes/pairings.js';
import { createGenerateTitleRouter } from './routes/generateTitle.js';
import { createAuthRouter } from './routes/auth.js';
import { createBlueprintRouter } from './routes/blueprints.js';

const PORT = parseInt(process.env.PORT || '3001', 10);

const app = express();
app.set('trust proxy', 1);
app.use(corsMiddleware);
app.use(express.json());
app.use(cookieParser());

// Load flavor data into memory
console.log('[server] Loading flavor database...');
const db = loadDatabase();

// Routes
app.use('/api', createAuthRouter());
app.use('/api', createBlueprintRouter());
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
