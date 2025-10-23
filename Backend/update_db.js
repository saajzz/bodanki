const { Pool } = require('pg');
const fs = require('fs').promises;
const path = require('path');

const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'bodanki',
    password: 'asdfghjkl',
    port: 5432,
});

async function updateSchema() {
    try {
        // Start a transaction
        await pool.query('BEGIN');

        // Drop the existing rating column if it exists
        await pool.query('ALTER TABLE review_history DROP COLUMN IF EXISTS rating');
        console.log('✅ Dropped existing rating column');

        // Add the rating column with the correct constraint
        await pool.query(`
            ALTER TABLE review_history 
            ADD COLUMN rating VARCHAR(20) CHECK (rating IN ('again', 'hard', 'good', 'easy'))
        `);
        console.log('✅ Added new rating column with constraints');

        // Add indexes for better performance
        await pool.query('CREATE INDEX IF NOT EXISTS idx_review_history_user_date ON review_history(user_id, review_date)');
        await pool.query('CREATE INDEX IF NOT EXISTS idx_card_stats_user ON card_stats(user_id)');
        console.log('✅ Created indexes');

        // Add columns to card_stats table for spaced repetition
        await pool.query(`
            ALTER TABLE card_stats 
            ADD COLUMN IF NOT EXISTS ease_factor FLOAT DEFAULT 2.5,
            ADD COLUMN IF NOT EXISTS interval INTEGER DEFAULT 0,
            ADD COLUMN IF NOT EXISTS repetitions INTEGER DEFAULT 0
        `);
        console.log('✅ Added spaced repetition columns');

        // Commit the transaction
        await pool.query('COMMIT');
        console.log('✅ Schema update completed successfully');
    } catch (error) {
        await pool.query('ROLLBACK');
        console.error('Error updating schema:', error);
    } finally {
        await pool.end();
    }
}

updateSchema(); 