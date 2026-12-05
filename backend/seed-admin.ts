/**
 * Run once to seed the admin account into the production Neon DB.
 * Usage: npx ts-node seed-admin.ts
 */
import bcrypt from 'bcryptjs';
import { pool } from './src/config/db';

async function seedAdmin() {
    const email = process.env.ADMIN_SEED_EMAIL || 'admin@justlputhings.local';
    const password = process.env.ADMIN_SEED_PASSWORD || 'ChangeMe123!';
    const name = process.env.ADMIN_SEED_NAME || 'Platform Admin';

    const hash = await bcrypt.hash(password, 12);

    const result = await pool.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, 'ADMIN')
         ON CONFLICT (email) DO UPDATE
           SET role = 'ADMIN',
               password_hash = EXCLUDED.password_hash
         RETURNING id, email, role`,
        [name, email, hash]
    );

    console.log('✅ Admin user seeded:', result.rows[0]);
    await pool.end();
}

seedAdmin().catch((err) => {
    console.error('❌ Seed failed:', err.message);
    process.exit(1);
});
