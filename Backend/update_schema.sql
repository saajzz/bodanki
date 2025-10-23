-- Add columns to card_stats table
ALTER TABLE card_stats 
ADD COLUMN IF NOT EXISTS ease_factor FLOAT DEFAULT 2.5,
ADD COLUMN IF NOT EXISTS interval INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS repetitions INTEGER DEFAULT 0;

-- Add performance_rating column to review_history table
ALTER TABLE review_history 
ADD COLUMN IF NOT EXISTS performance_rating INTEGER CHECK (performance_rating >= 0 AND performance_rating <= 5);

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_review_history_user_date ON review_history(user_id, review_date);
CREATE INDEX IF NOT EXISTS idx_card_stats_user ON card_stats(user_id); 