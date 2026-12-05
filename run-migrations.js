/**
 * run-migrations.js
 * -----------------
 * Runs all SQL migration files in /backend/migrations in order against
 * the local Docker PostgreSQL instance defined by DATABASE_URL in backend/.env
 *
 * Usage (from project root):
 *   node run-migrations.js
 */

// Use pg from backend/node_modules
const { Client } = require('./backend/node_modules/pg');
const fs = require('fs');
const path = require('path');
require('./backend/node_modules/dotenv').config({ path: path.join(__dirname, 'backend', '.env') });

const MIGRATIONS_DIR = path.join(__dirname, 'backend', 'migrations');

async function runMigrations() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });

  try {
    await client.connect();
    console.log('✅ Connected to local PostgreSQL.');

    // Ensure migration tracking table exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS _migrations (
        id SERIAL PRIMARY KEY,
        filename TEXT UNIQUE NOT NULL,
        applied_at TIMESTAMP WITH TIME ZONE DEFAULT now()
      );
    `);

    const applied = new Set(
      (await client.query('SELECT filename FROM _migrations')).rows.map(r => r.filename)
    );

    const files = fs.readdirSync(MIGRATIONS_DIR)
      .filter(f => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      if (applied.has(file)) {
        console.log(`⏭  Skipping (already applied): ${file}`);
        continue;
      }

      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      console.log(`⚙️  Applying: ${file} …`);
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO _migrations (filename) VALUES ($1)', [file]);
        await client.query('COMMIT');
        console.log(`✅ Applied: ${file}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(`Migration failed on ${file}: ${err.message}`);
      }
    }

    console.log('\n🎉 All migrations applied successfully!');
  } catch (err) {
    console.error('❌ Migration error:', err.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

runMigrations();

