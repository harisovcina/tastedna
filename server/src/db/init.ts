#!/usr/bin/env tsx
/**
 * Database initialization script
 * Runs schema.sql to create tables and indexes
 */

import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { Pool } from '@neondatabase/serverless';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function initDatabase() {
  console.log('[db] Initializing database...');

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  try {
    // Read schema file
    const schemaPath = join(__dirname, 'schema.sql');
    const schema = readFileSync(schemaPath, 'utf-8');

    // Execute schema as a single query
    console.log('[db] Running schema.sql...');
    await pool.query(schema);

    console.log('[db] ✓ Database initialized successfully!');
    console.log('[db] Tables created:');
    console.log('[db]   - users');
    console.log('[db]   - blueprints');
    console.log('[db]   - indexes and triggers');

    await pool.end();
    process.exit(0);
  } catch (error) {
    console.error('[db] ✗ Error initializing database:', error);
    await pool.end();
    process.exit(1);
  }
}

initDatabase();
