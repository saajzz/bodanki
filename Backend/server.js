const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');
const bodyParser = require('body-parser');
const path = require('path');

// Database connection setup
const pool = new Pool({
  user: 'postgres',     // default PostgreSQL user, change if different
  host: 'localhost',
  database: 'bodanki',
  password: 'asdfghjkl',  // Make sure this password is correct
  port: 5432,
});

// Database initialization
async function initializeDatabase() {
    try {
        // Create users table if it doesn't exist
        await pool.query(`
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                username VARCHAR(100) NOT NULL,
                email VARCHAR(255) UNIQUE NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✅ Users table initialized');

        // Create decks table if it doesn't exist
        await pool.query(`
            CREATE TABLE IF NOT EXISTS decks (
                id SERIAL PRIMARY KEY,
                user_id INTEGER REFERENCES users(id),
                name VARCHAR(100) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✅ Decks table initialized');

        // Create flashcards table if it doesn't exist
        await pool.query(`
            CREATE TABLE IF NOT EXISTS flashcards (
                id SERIAL PRIMARY KEY,
                user_id INTEGER REFERENCES users(id),
                deck_id INTEGER REFERENCES decks(id),
                question TEXT NOT NULL,
                answer TEXT NOT NULL,
                content_type VARCHAR(50) DEFAULT 'html',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✅ Flashcards table initialized');

        // Create card_stats table if it doesn't exist
        await pool.query(`
            CREATE TABLE IF NOT EXISTS card_stats (
                id SERIAL PRIMARY KEY,
                user_id INTEGER REFERENCES users(id),
                flashcard_id INTEGER REFERENCES flashcards(id),
                last_review_date TIMESTAMP,
                CONSTRAINT unique_user_flashcard UNIQUE (user_id, flashcard_id)
            )
        `);
        console.log('✅ Card stats table initialized');

        // Create review_history table if it doesn't exist
        await pool.query(`
            CREATE TABLE IF NOT EXISTS review_history (
                id SERIAL PRIMARY KEY,
                user_id INTEGER REFERENCES users(id),
                flashcard_id INTEGER REFERENCES flashcards(id),
                review_date TIMESTAMP NOT NULL,
                rating VARCHAR(20) CHECK (rating IN ('again', 'hard', 'good', 'easy')),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✅ Review history table initialized');

        // Create study_sessions table if it doesn't exist
        await pool.query(`
            CREATE TABLE IF NOT EXISTS study_sessions (
                id SERIAL PRIMARY KEY,
                user_id INTEGER REFERENCES users(id),
                start_time TIMESTAMP NOT NULL,
                end_time TIMESTAMP,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✅ Study sessions table initialized');

    } catch (error) {
        console.error('Database initialization error:', error);
        process.exit(1);
    }
}

// Make the connection test more verbose
pool.query('SELECT NOW()', (err, res) => {
    if (err) {
        console.error('Database connection error:', err.message);
        console.error('Please check your database credentials');
        console.error('Full error:', err);
        process.exit(1);
    } else {
        console.log('✅ Database connected successfully');
        initializeDatabase();
        // Test users table
        pool.query('SELECT COUNT(*) FROM users')
            .then(result => console.log('Users table exists with', result.rows[0].count, 'users'))
            .catch(err => console.error('Users table error:', err));
    }
});

// Express app setup
const app = express();

// Middleware for logging
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
});

// Middleware
app.use(cors({
    origin: 'http://localhost:5000',
    credentials: true
}));
app.use(bodyParser.json());

// Serve static files from the Frontend directory
app.use(express.static(path.join(__dirname, '../Frontend')));

// Health check endpoint
app.get('/api/health', (req, res) => {
    console.log('Health check endpoint called');
    res.json({ status: 'ok', message: 'Server is running' });
});

// Root endpoint - should be before static file serving
app.get('/', (req, res) => {
    // Check if this is an API request
    if (req.headers.accept && req.headers.accept.includes('application/json')) {
        res.json({ status: 'ok', message: 'Server is running' });
    } else {
        // Serve the index.html file
        res.sendFile(path.join(__dirname, '../Frontend/index.html'));
    }
});

// JWT secret key
const JWT_SECRET = 'your_secret_key';

// User Registration
app.post('/api/register', async (req, res) => {
    console.log('Registration attempt received:', req.body);
    const { username, email, password } = req.body;
    
    if (!username || !email || !password) {
        console.log('Registration failed: Missing required fields');
        return res.status(400).json({ error: 'All fields are required' });
    }
    
    try {
        const existingUser = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        console.log('Existing user check:', { exists: existingUser.rows.length > 0 });
        
        if (existingUser.rows.length > 0) {
            return res.status(400).json({ error: 'Email already registered' });
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);
        const result = await pool.query(
            'INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id, email, username',
            [username, email, hashedPassword]
        );
        
        console.log('Registration successful:', { userId: result.rows[0].id });
        res.status(201).json({ 
            message: 'Registration successful',
            user: {
                id: result.rows[0].id,
                email: result.rows[0].email,
                username: result.rows[0].username
            }
        });
    } catch (err) {
        console.error('Registration error:', err);
        res.status(500).json({ error: 'Error during registration: ' + err.message });
    }
});

// User Login
app.post('/api/login', async (req, res) => {
    console.log('Login attempt received:', req.body);
    const { email, password } = req.body;
    
    if (!email || !password) {
        console.log('Login failed: Missing email or password');
        return res.status(400).json({ error: 'Email and password are required' });
    }

    try {
        const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        console.log('User lookup result:', { found: result.rows.length > 0 });
        
        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'User not found' });
        }

        const user = result.rows[0];
        const validPassword = await bcrypt.compare(password, user.password_hash);
        console.log('Password validation:', { valid: validPassword });

        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid password' });
        }

        const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '1h' });
        console.log('Login successful, token generated for user:', user.id);
        res.json({ token });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: 'Error during login: ' + err.message });
    }
});

// Middleware to verify JWT token
const verifyToken = (req, res, next) => {
  const token = req.headers['authorization'];
  if (!token) return res.status(403).json({ error: 'No token provided' });

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) return res.status(500).json({ error: 'Failed to authenticate token' });
    req.userId = decoded.userId;
    next();
  });
};

// CRUD for Flashcards
app.post('/api/flashcards', verifyToken, async (req, res) => {
    const { question, answer, deck_id } = req.body;
    
    try {
        // Validate required fields
        if (!question || !answer || !deck_id) {
            return res.status(400).json({ error: 'Question, answer, and deck_id are required' });
        }

        // Validate deck_id is a number
        const deckIdInt = parseInt(deck_id, 10);
        if (isNaN(deckIdInt)) {
            return res.status(400).json({ error: 'Invalid deck ID format' });
        }

        // Verify the deck exists and belongs to the user
        const deckCheck = await pool.query(
            'SELECT * FROM decks WHERE id = $1 AND user_id = $2',
            [deckIdInt, req.userId]
        );

        if (deckCheck.rows.length === 0) {
            return res.status(404).json({ error: 'Deck not found or unauthorized' });
        }

        // Create the flashcard
        const result = await pool.query(
            'INSERT INTO flashcards (user_id, deck_id, question, answer, content_type) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [req.userId, deckIdInt, question, answer, 'html']
        );

        console.log('Flashcard created:', result.rows[0]);
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error('Error creating flashcard:', err);
        res.status(500).json({ error: 'Error creating flashcard: ' + err.message });
    }
});

app.get('/api/flashcards', verifyToken, async (req, res) => {
    try {
        const { deck_id } = req.query;
        let query = 'SELECT * FROM flashcards WHERE user_id = $1';
        let params = [req.userId];
        
        if (deck_id && deck_id !== 'null' && deck_id !== 'undefined') {
            // Convert deck_id to integer and validate
            const deckIdInt = parseInt(deck_id, 10);
            if (!isNaN(deckIdInt)) {
                query += ' AND deck_id = $2';
                params.push(deckIdInt);
            } else {
                throw new Error('Invalid deck ID format');
            }
        }
        
        console.log('Executing query:', query, 'with params:', params);
        const result = await pool.query(query, params);
        res.json(result.rows);
    } catch (err) {
        console.error('Error fetching flashcards:', err);
        res.status(500).json({ error: 'Error fetching flashcards: ' + err.message });
    }
});

// Update flashcard
app.put('/api/flashcards/:id', verifyToken, async (req, res) => {
    const { id } = req.params;
    const { question, answer, deck_id } = req.body;
    
    try {
        // First verify the card exists and belongs to the user
        const checkCard = await pool.query(
            'SELECT * FROM flashcards WHERE id = $1 AND user_id = $2',
            [id, req.userId]
        );
        
        if (checkCard.rows.length === 0) {
            return res.status(404).json({ error: 'Flashcard not found or unauthorized' });
        }
        
        // Use the existing deck_id if not provided in the request
        const targetDeckId = deck_id || checkCard.rows[0].deck_id;
        
        // If deck_id is provided, verify it exists and belongs to the user
        if (deck_id) {
            const checkDeck = await pool.query(
                'SELECT * FROM decks WHERE id = $1 AND user_id = $2',
                [targetDeckId, req.userId]
            );
            
            if (checkDeck.rows.length === 0) {
                return res.status(404).json({ error: 'Deck not found or unauthorized' });
            }
        }
        
        // Update the flashcard
        const result = await pool.query(
            'UPDATE flashcards SET question = $1, answer = $2, deck_id = $3 WHERE id = $4 AND user_id = $5 RETURNING *',
            [question, answer, targetDeckId, id, req.userId]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Failed to update flashcard' });
        }
        
        res.json(result.rows[0]);
    } catch (err) {
        console.error('Error updating flashcard:', err);
        res.status(500).json({ error: 'Error updating flashcard: ' + err.message });
    }
});

// Delete flashcard
app.delete('/api/flashcards/:id', verifyToken, async (req, res) => {
    const { id } = req.params;
    
    try {
        // Start a transaction
        await pool.query('BEGIN');
        
        // First, verify that the card belongs to the user
        const cardCheck = await pool.query(
            'SELECT * FROM flashcards WHERE id = $1 AND user_id = $2',
            [id, req.userId]
        );
        
        if (cardCheck.rows.length === 0) {
            await pool.query('ROLLBACK');
            return res.status(404).json({ error: 'Card not found or unauthorized' });
        }

        // Delete related records in card_stats
        await pool.query(
            'DELETE FROM card_stats WHERE flashcard_id = $1',
            [id]
        );

        // Delete related records in review_history
        await pool.query(
            'DELETE FROM review_history WHERE flashcard_id = $1',
            [id]
        );

        // Finally, delete the flashcard
        const result = await pool.query(
            'DELETE FROM flashcards WHERE id = $1 AND user_id = $2 RETURNING *',
            [id, req.userId]
        );

        await pool.query('COMMIT');

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Card not found or unauthorized' });
        }

        res.json({ message: 'Card deleted successfully', card: result.rows[0] });
    } catch (err) {
        await pool.query('ROLLBACK');
        console.error('Error deleting flashcard:', err);
        res.status(500).json({ error: 'Error deleting flashcard: ' + err.message });
    }
});

// Create deck table in PostgreSQL first:
/*
CREATE TABLE decks (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE flashcards ADD COLUMN deck_id INTEGER REFERENCES decks(id);
*/

// Deck routes
app.post('/api/decks', verifyToken, async (req, res) => {
    const { name } = req.body;
    try {
        // Check if name is provided
        if (!name) {
            return res.status(400).json({ error: 'Deck name is required' });
        }

        // Log for debugging
        console.log('Creating deck:', { userId: req.userId, name });

        const result = await pool.query(
            'INSERT INTO decks (user_id, name) VALUES ($1, $2) RETURNING *',
            [req.userId, name]
        );
        
        // Log success
        console.log('Deck created:', result.rows[0]);
        
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error('Error creating deck:', err);
        res.status(500).json({ error: 'Error creating deck: ' + err.message });
    }
});

app.get('/api/decks', verifyToken, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT 
                d.*,
                COUNT(f.id) as total_cards,
                MAX(cs.last_review_date) as last_studied
            FROM decks d
            LEFT JOIN flashcards f ON d.id = f.deck_id
            LEFT JOIN card_stats cs ON f.id = cs.flashcard_id
            WHERE d.user_id = $1
            GROUP BY d.id
            ORDER BY d.name
        `, [req.userId]);
        
        res.json(result.rows);
    } catch (error) {
        console.error('Error fetching decks:', error);
        res.status(500).json({ error: 'Error fetching decks' });
    }
});

// Record a review
app.post('/api/reviews', verifyToken, async (req, res) => {
    console.log('Review recording attempt:', req.body);
    const { flashcardId, reviewDate, rating } = req.body;
    
    try {
        // Start a transaction
        await pool.query('BEGIN');

        // Record the review
        await pool.query(
            'INSERT INTO review_history (user_id, flashcard_id, review_date, rating) VALUES ($1, $2, $3, $4)',
            [req.userId, flashcardId, reviewDate || new Date(), rating]
        );

        // Update card stats
        await pool.query(
            `INSERT INTO card_stats (user_id, flashcard_id, last_review_date)
             VALUES ($1, $2, $3)
             ON CONFLICT (user_id, flashcard_id)
             DO UPDATE SET last_review_date = EXCLUDED.last_review_date`,
            [req.userId, flashcardId, reviewDate || new Date()]
        );

        // Commit the transaction
        await pool.query('COMMIT');
        
        console.log('Review recorded successfully');
        res.json({ message: 'Review recorded successfully' });
    } catch (err) {
        // Rollback in case of error
        await pool.query('ROLLBACK');
        console.error('Error recording review:', err);
        res.status(500).json({ error: 'Error recording review: ' + err.message });
    }
});

// Statistics endpoint
app.get('/api/statistics', verifyToken, async (req, res) => {
    console.log('Statistics requested for user:', req.userId);
    try {
        // Get total cards
        const totalCardsResult = await pool.query(
            'SELECT COUNT(*) FROM flashcards WHERE user_id = $1',
            [req.userId]
        );
        console.log('Total cards:', totalCardsResult.rows[0]);

        // Get total decks
        const totalDecksResult = await pool.query(
            'SELECT COUNT(*) FROM decks WHERE user_id = $1',
            [req.userId]
        );
        console.log('Total decks:', totalDecksResult.rows[0]);

        // Get cards studied today
        const studiedTodayResult = await pool.query(
            'SELECT COUNT(DISTINCT flashcard_id) FROM review_history WHERE user_id = $1 AND DATE(review_date) = CURRENT_DATE',
            [req.userId]
        );
        console.log('Studied today:', studiedTodayResult.rows[0]);

        // Get mastered cards (reviewed more than 5 times)
        const masteredCardsResult = await pool.query(`
            SELECT COUNT(DISTINCT flashcard_id) as count
            FROM (
                SELECT flashcard_id
                FROM review_history 
                WHERE user_id = $1 
                GROUP BY flashcard_id 
                HAVING COUNT(*) >= 5
            ) as mastered`,
            [req.userId]
        );
        console.log('Mastered cards:', masteredCardsResult.rows[0]);

        // Get learning history for last 7 days
        const learningHistoryResult = await pool.query(`
            WITH RECURSIVE dates AS (
                SELECT generate_series(
                    CURRENT_DATE - INTERVAL '6 days',
                    CURRENT_DATE,
                    '1 day'::interval
                )::date as date
            )
            SELECT 
                dates.date,
                COALESCE(COUNT(DISTINCT rh.flashcard_id), 0) as count
            FROM dates
            LEFT JOIN review_history rh ON DATE(rh.review_date) = dates.date AND rh.user_id = $1
            GROUP BY dates.date
            ORDER BY dates.date`,
            [req.userId]
        );
        console.log('Learning history:', learningHistoryResult.rows);

        // Get review ratings distribution
        const reviewRatingsResult = await pool.query(`
            SELECT rating, COUNT(*) as count 
            FROM review_history
            WHERE user_id = $1 AND rating IS NOT NULL
            GROUP BY rating`,
            [req.userId]
        );
        console.log('Review ratings:', reviewRatingsResult.rows);

        // Get study streak
        const streakResult = await pool.query(`
            WITH RECURSIVE dates AS (
                SELECT CURRENT_DATE as date
                UNION ALL
                SELECT date - 1
                FROM dates
                WHERE EXISTS (
                    SELECT 1 FROM review_history
                    WHERE user_id = $1
                    AND DATE(review_date) = date - 1
                )
                AND date > CURRENT_DATE - INTERVAL '30 days'
            )
            SELECT COUNT(*) as streak
            FROM dates`,
            [req.userId]
        );
        console.log('Study streak:', streakResult.rows[0]);

        const response = {
            totalCards: parseInt(totalCardsResult.rows[0].count) || 0,
            totalDecks: parseInt(totalDecksResult.rows[0].count) || 0,
            studiedToday: parseInt(studiedTodayResult.rows[0].count) || 0,
            masteredCards: parseInt(masteredCardsResult.rows[0].count) || 0,
            learningHistory: learningHistoryResult.rows.map(row => ({
                date: row.date,
                count: parseInt(row.count)
            })),
            reviewRatings: reviewRatingsResult.rows.map(row => ({
                rating: row.rating,
                count: parseInt(row.count)
            })),
            streak: parseInt(streakResult.rows[0].streak) || 0
        };
        
        console.log('Sending statistics response:', response);
        res.json(response);
    } catch (err) {
        console.error('Error fetching statistics:', err);
        res.status(500).json({ error: 'Error fetching statistics: ' + err.message });
    }
});

// Profile endpoint
app.get('/api/user/profile', verifyToken, async (req, res) => {
    try {
        // Get user info
        const userResult = await pool.query(
            'SELECT username, email, created_at FROM users WHERE id = $1',
            [req.userId]
        );

        if (userResult.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Get total study time (in minutes)
        const studyTimeResult = await pool.query(`
            SELECT COALESCE(SUM(EXTRACT(EPOCH FROM (end_time - start_time))/60), 0) as total_minutes
            FROM study_sessions 
            WHERE user_id = $1`,
            [req.userId]
        );

        // Get cards created
        const cardsCreatedResult = await pool.query(
            'SELECT COUNT(*) FROM flashcards WHERE user_id = $1',
            [req.userId]
        );

        // Calculate current streak
        const streakResult = await pool.query(`
            WITH RECURSIVE dates AS (
                SELECT CURRENT_DATE as date
                UNION ALL
                SELECT date - 1
                FROM dates
                WHERE EXISTS (
                    SELECT 1 FROM review_history
                    WHERE user_id = $1
                    AND DATE(review_date) = date - 1
                )
            )
            SELECT COUNT(*) as streak
            FROM dates`,
            [req.userId]
        );

        const user = userResult.rows[0];
        res.json({
            username: user.username,
            email: user.email,
            joinDate: user.created_at,
            totalStudyTime: Math.round(studyTimeResult.rows[0].total_minutes) || 0,
            cardsCreated: parseInt(cardsCreatedResult.rows[0].count) || 0,
            currentStreak: parseInt(streakResult.rows[0].streak) || 0
        });
    } catch (err) {
        console.error('Error fetching profile:', err);
        res.status(500).json({ error: 'Error fetching profile' });
    }
});

// Add study session tracking
app.post('/api/study-sessions/start', verifyToken, async (req, res) => {
    try {
        const result = await pool.query(
            'INSERT INTO study_sessions (user_id, start_time) VALUES ($1, CURRENT_TIMESTAMP) RETURNING id',
            [req.userId]
        );
        res.json({ sessionId: result.rows[0].id });
    } catch (err) {
        console.error('Error starting study session:', err);
        res.status(500).json({ error: 'Error starting study session' });
    }
});

app.post('/api/study-sessions/:sessionId/end', verifyToken, async (req, res) => {
    const { sessionId } = req.params;
    try {
        await pool.query(
            'UPDATE study_sessions SET end_time = CURRENT_TIMESTAMP WHERE id = $1 AND user_id = $2',
            [sessionId, req.userId]
        );
        res.json({ message: 'Study session ended' });
    } catch (err) {
        console.error('Error ending study session:', err);
        res.status(500).json({ error: 'Error ending study session' });
    }
});

// Get recent activity
app.get('/api/activity', verifyToken, async (req, res) => {
    try {
        const recentActivity = await pool.query(`
            SELECT 
                'review' as type,
                f.question as card_name,
                d.name as deck_name,
                rh.review_date as date
            FROM review_history rh
            JOIN flashcards f ON rh.flashcard_id = f.id
            JOIN decks d ON f.deck_id = d.id
            WHERE rh.user_id = $1
            UNION ALL
            SELECT 
                'create' as type,
                f.question as card_name,
                d.name as deck_name,
                f.created_at as date
            FROM flashcards f
            JOIN decks d ON f.deck_id = d.id
            WHERE f.user_id = $1
            ORDER BY date DESC
            LIMIT 10
        `, [req.userId]);

        // Format activity for display
        const activities = recentActivity.rows.map(activity => ({
            description: activity.type === 'review' 
                ? `Reviewed card "${activity.card_name}" in deck "${activity.deck_name}"`
                : `Created new card "${activity.card_name}" in deck "${activity.deck_name}"`,
            date: activity.date,
            type: activity.type
        }));

        res.json(activities);

    } catch (error) {
        console.error('Error fetching activity:', error);
        res.status(500).json({ error: 'Error fetching activity' });
    }
});

// Get study progress data
app.get('/api/study-progress', verifyToken, async (req, res) => {
    try {
        // Get last 7 days of study data
        const studyData = await pool.query(`
            SELECT 
                DATE(review_date) as study_date,
                COUNT(*) as cards_studied
            FROM review_history
            WHERE user_id = $1
            AND review_date >= CURRENT_DATE - INTERVAL '7 days'
            GROUP BY DATE(review_date)
            ORDER BY study_date DESC
        `, [req.userId]);

        // Format data for charts
        const progressData = {
            dates: [],
            counts: []
        };

        // Fill in missing dates with zeros
        for (let i = 6; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            const dateStr = date.toISOString().split('T')[0];
            const studyEntry = studyData.rows.find(row => row.study_date === dateStr);
            
            progressData.dates.push(dateStr);
            progressData.counts.push(studyEntry ? parseInt(studyEntry.cards_studied) : 0);
        }

        res.json({
            progress: progressData
        });

    } catch (error) {
        console.error('Error fetching study progress:', error);
        res.status(500).json({ error: 'Error fetching study progress' });
    }
});

// Get due cards endpoint
app.get('/api/due-cards', verifyToken, async (req, res) => {
    try {
        const { deck_id } = req.query;
        const result = await pool.query(`
            SELECT f.*, cs.next_review_date
            FROM flashcards f
            LEFT JOIN card_stats cs ON f.id = cs.flashcard_id
            WHERE f.deck_id = $1 
            AND (cs.next_review_date IS NULL OR cs.next_review_date <= CURRENT_DATE)
        `, [deck_id]);
        
        res.json(result.rows);
    } catch (error) {
        console.error('Error fetching due cards:', error);
        res.status(500).json({ error: 'Error fetching due cards' });
    }
});

// Add organized decks endpoint
app.get('/api/decks/organized', verifyToken, async (req, res) => {
    try {
        const decks = await pool.query(`
            WITH deck_stats AS (
                SELECT 
                    d.id,
                    COUNT(f.id) as total_cards,
                    COUNT(CASE WHEN cs.next_review_date <= CURRENT_DATE THEN 1 END) as due_cards,
                    AVG(CASE WHEN cs.interval >= 30 THEN 100 ELSE (cs.interval::float / 30) * 100 END) as mastery_percentage
                FROM decks d
                LEFT JOIN flashcards f ON d.id = f.deck_id
                LEFT JOIN card_stats cs ON f.id = cs.flashcard_id
                WHERE d.user_id = $1
                GROUP BY d.id
            )
            SELECT 
                d.*,
                COALESCE(ds.total_cards, 0) as total_cards,
                COALESCE(ds.due_cards, 0) as due_cards,
                COALESCE(ds.mastery_percentage, 0) as mastery_percentage,
                ARRAY(
                    SELECT tag FROM deck_tags dt 
                    WHERE dt.deck_id = d.id
                ) as tags
            FROM decks d
            LEFT JOIN deck_stats ds ON d.id = ds.id
            WHERE d.user_id = $1
            ORDER BY d.name
        `, [req.userId]);

        res.json(decks.rows);
    } catch (error) {
        console.error('Error fetching organized decks:', error);
        res.status(500).json({ error: 'Error fetching organized decks' });
    }
});

// Add deck tags
app.post('/api/decks/:id/tags', verifyToken, async (req, res) => {
    const { id } = req.params;
    const { tags } = req.body;

    try {
        await pool.query('BEGIN');

        // Delete existing tags
        await pool.query(
            'DELETE FROM deck_tags WHERE deck_id = $1',
            [id]
        );

        // Insert new tags
        for (const tag of tags) {
            await pool.query(
                'INSERT INTO deck_tags (deck_id, tag) VALUES ($1, $2)',
                [id, tag]
            );
        }

        await pool.query('COMMIT');
        res.json({ message: 'Tags updated successfully' });
    } catch (error) {
        await pool.query('ROLLBACK');
        console.error('Error updating deck tags:', error);
        res.status(500).json({ error: 'Error updating deck tags' });
    }
});

// Get decks with due cards
app.get('/api/due-decks', verifyToken, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT 
                d.id,
                d.name,
                COUNT(CASE WHEN cs.next_review_date <= CURRENT_DATE THEN 1 END) as due_count
            FROM decks d
            LEFT JOIN flashcards f ON d.id = f.deck_id
            LEFT JOIN card_stats cs ON f.id = cs.flashcard_id
            WHERE d.user_id = $1
            GROUP BY d.id, d.name
            HAVING COUNT(CASE WHEN cs.next_review_date <= CURRENT_DATE THEN 1 END) > 0
            ORDER BY due_count DESC
        `, [req.userId]);
        
        res.json(result.rows);
    } catch (error) {
        console.error('Error fetching due decks:', error);
        res.status(500).json({ error: 'Error fetching due decks' });
    }
});

// Update deck
app.put('/api/decks/:id', verifyToken, async (req, res) => {
    const { id } = req.params;
    const { name } = req.body;
    try {
        const result = await pool.query(
            'UPDATE decks SET name = $1 WHERE id = $2 AND user_id = $3 RETURNING *',
            [name, id, req.userId]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Deck not found' });
        }
        
        res.json(result.rows[0]);
    } catch (error) {
        console.error('Error updating deck:', error);
        res.status(500).json({ error: 'Error updating deck' });
    }
});

// Delete deck
app.delete('/api/decks/:id', verifyToken, async (req, res) => {
    const { id } = req.params;
    try {
        await pool.query('BEGIN');
        
        // Delete all flashcards in the deck
        await pool.query(
            'DELETE FROM flashcards WHERE deck_id = $1 AND user_id = $2',
            [id, req.userId]
        );
        
        // Delete the deck
        const result = await pool.query(
            'DELETE FROM decks WHERE id = $1 AND user_id = $2 RETURNING *',
            [id, req.userId]
        );
        
        await pool.query('COMMIT');
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Deck not found' });
        }
        
        res.json({ message: 'Deck deleted successfully' });
    } catch (error) {
        await pool.query('ROLLBACK');
        console.error('Error deleting deck:', error);
        res.status(500).json({ error: 'Error deleting deck' });
    }
});

// Update the single flashcard GET endpoint as well
app.get('/api/flashcards/:id', verifyToken, async (req, res) => {
    try {
        const { id } = req.params;
        
        // Validate and convert ID to integer
        const cardId = parseInt(id, 10);
        if (isNaN(cardId)) {
            return res.status(400).json({ error: 'Invalid card ID format' });
        }
        
        const result = await pool.query(
            'SELECT * FROM flashcards WHERE id = $1 AND user_id = $2',
            [cardId, req.userId]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Card not found' });
        }
        
        res.json(result.rows[0]);
    } catch (err) {
        console.error('Error fetching flashcard:', err);
        res.status(500).json({ error: 'Error fetching flashcard: ' + err.message });
    }
});

// Start the server
app.listen(5000, () => {
  console.log('Server is running on port 5000');
  console.log('Available at http://localhost:5000');
  console.log('CORS enabled for: http://localhost:8080');
});