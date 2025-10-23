const API_URL = 'http://localhost:5000/api';
let jwtToken = localStorage.getItem('token');
let currentDeckId = null;
let studySession = null;
let isAnswerShown = false;
let currentStudyMode = false;

// Check authentication
if (!jwtToken) {
    window.location.href = 'index.html';
}

// Initialize
window.onload = async () => {
    if (!jwtToken) {
        window.location.href = 'index.html';
        return;
    }
    
    try {
        // Test API connection
        const response = await fetch(`${API_URL}/health`, {
            headers: { 
                'Authorization': jwtToken,
                'Accept': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error('API connection failed');
    }
    
    setupEventListeners();
        setupProfileRefresh();
        setupDashboardRefresh();
        await loadDecks();
        await refreshDashboardData();
        
        // Handle hash-based navigation
        const hash = window.location.hash.substring(1);
        if (hash === 'study') {
            document.querySelector('[data-tab="study"]').click();
        } else if (hash === 'manage') {
            document.querySelector('[data-tab="edit"]').click();
        }
    } catch (error) {
        console.error('Initialization error:', error);
        alert('Failed to connect to server. Please make sure the server is running.');
        window.location.href = 'index.html';
    }
};

function setupEventListeners() {
    // Tab switching
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            
            btn.classList.add('active');
            const tabContent = document.getElementById(`${btn.dataset.tab}Tab`);
            if (tabContent) {
            tabContent.classList.add('active');
            
                if (btn.dataset.tab === 'study') {
                    await loadDecks();
                } else if (btn.dataset.tab === 'edit') {
                    await loadDecksForEditing();
                }
            }
        });
    });

    // Create deck button
    document.getElementById('createDeckBtn')?.addEventListener('click', async () => {
        const name = prompt('Enter deck name:');
        if (name) {
            await createDeck(name);
            document.querySelector('[data-tab="edit"]').click();
        }
    });

    // Card form submission
    document.getElementById('cardForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        await saveCard();
    });

    // Modal close button
    document.querySelector('.close')?.addEventListener('click', () => {
        document.getElementById('cardModal').style.display = 'none';
    });

    // Logout button
    document.getElementById('logoutBtn')?.addEventListener('click', () => {
        localStorage.removeItem('token');
        window.location.href = 'index.html';
    });

    // Close modal when clicking outside
    window.addEventListener('click', (event) => {
        const modal = document.getElementById('cardModal');
        if (event.target === modal) {
            modal.style.display = 'none';
        }
    });

    // Add spacebar functionality for study session
    document.addEventListener('keydown', function(event) {
        if (event.code === 'Space' && currentStudyMode && studySession) {
            event.preventDefault(); // Prevent page scroll
            if (isAnswerShown) {
                // If answer is shown, move to next card
                nextCard();
            } else {
                // If answer is not shown, show it
                showAnswer();
            }
        }
    });
}

// Deck Management Functions
async function createDeck(name) {
    try {
        const response = await fetch(`${API_URL}/decks`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': jwtToken
            },
            body: JSON.stringify({ name })
        });
        
        if (!response.ok) throw new Error('Failed to create deck');
        
        await loadDecksForEditing();
        await loadDecks();
    } catch (error) {
        console.error('Error creating deck:', error);
        alert('Failed to create deck');
    }
}

async function loadDecksForEditing() {
    try {
        const response = await fetch(`${API_URL}/decks`, {
            headers: { 'Authorization': jwtToken }
        });
        
        if (!response.ok) throw new Error('Failed to load decks');
        
        const decks = await response.json();
        const accordion = document.getElementById('deckAccordion');
        
        if (decks.length === 0) {
            accordion.innerHTML = `
                <div class="no-decks">
                    <p>No decks yet. Create your first deck!</p>
                </div>
            `;
            return;
        }

        accordion.innerHTML = decks.map(deck => `
            <div class="deck-item">
                <div class="deck-header">
                    <div class="deck-info" onclick="toggleDeck(${deck.id})">
                        <h3>${deck.name}</h3>
                        <span>${deck.total_cards || 0} cards</span>
                    </div>
                    <div class="deck-actions">
                        <button class="icon-btn" onclick="editDeckName(${deck.id}, '${escapeHtml(deck.name)}')">
                            <span class="material-icons">edit</span>
                        </button>
                        <button class="icon-btn" onclick="deleteDeck(${deck.id})">
                            <span class="material-icons">delete</span>
                        </button>
                        <button class="add-card-btn" onclick="showAddCardModal(${deck.id})">
                            <span class="material-icons">add</span> Add Card
                        </button>
                    </div>
                </div>
                <div class="deck-content" id="deck-${deck.id}">
                    <div class="card-list" id="cards-${deck.id}"></div>
                </div>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading decks:', error);
        document.getElementById('deckAccordion').innerHTML = 
            '<p class="error">Error loading decks. Please try again.</p>';
    }
}

// Load all decks for study
async function loadDecks() {
    try {
        const response = await fetch(`${API_URL}/decks`, {
            headers: { 'Authorization': jwtToken }
        });
        
        if (!response.ok) throw new Error('Failed to load decks');
        
        const decks = await response.json();
        const decksList = document.getElementById('decksList');
        const studyTab = document.getElementById('studyTab');
        
        if (!decksList) {
            console.error('Decks list container not found');
            if (studyTab) {
                studyTab.innerHTML = `
                    <div class="deck-list">
                        <h3>All Decks</h3>
                        <div id="decksList">
                            <!-- Will be populated in the next render -->
                        </div>
                    </div>
                `;
                // Try to get the element again after creating it
                return await loadDecks();
            }
            return;
        }
        
        if (decks.length === 0) {
            decksList.innerHTML = `
                <div class="no-decks">
                    <p>No decks available.</p>
                    <button onclick="document.querySelector('[data-tab=edit]').click()" class="primary-btn">
                        Create New Deck
                    </button>
                </div>
            `;
            return;
        }

        decksList.innerHTML = decks.map(deck => `
            <div class="deck-card">
                <h3>${deck.name}</h3>
                <p>${deck.total_cards || 0} cards total</p>
                <div class="deck-stats">
                    <p>Last studied: ${deck.last_studied ? formatDate(deck.last_studied) : 'Never'}</p>
                </div>
                <button onclick="startStudySession(${deck.id})" class="study-btn">
                    <span class="material-icons">school</span> Study Deck
                </button>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading decks:', error);
        const decksList = document.getElementById('decksList');
        if (decksList) {
            decksList.innerHTML = '<p class="error">Error loading decks. Please try again.</p>';
        }
    }
}

// Study Functions
async function startStudySession(deckId) {
    try {
        currentStudyMode = true;  // Set study mode to true when starting
        const response = await fetch(`${API_URL}/flashcards?deck_id=${deckId}`, {
            headers: { 'Authorization': jwtToken }
        });
        
        if (!response.ok) throw new Error('Failed to fetch cards');
        
        let cards = await response.json();
        
        if (!cards || cards.length === 0) {
            document.getElementById('studyTab').innerHTML = `
                <div class="study-complete">
                    <h3>No cards in this deck!</h3>
                    <p>Add some cards to start studying.</p>
                    <button onclick="showAddCardModal(${deckId})" class="primary-btn">Add Cards</button>
                    <button onclick="backToDecks()" class="secondary-btn">Back to Decks</button>
                </div>
            `;
            return;
        }

        // Shuffle the cards
        cards = [...cards].sort(() => Math.random() - 0.5);

        studySession = {
            cards: cards,
            currentIndex: 0,
            totalCards: cards.length,
            deckId: deckId
        };

        renderStudyInterface();
        showCurrentCard();
        isAnswerShown = false;  // Reset the answer shown flag
    } catch (error) {
        currentStudyMode = false;  // Set to false if there's an error
        console.error('Error starting study session:', error);
        document.getElementById('studyTab').innerHTML = `
            <div class="error-message">
                <p>Error loading study session. Please try again.</p>
                <button onclick="backToDecks()" class="primary-btn">Back to Decks</button>
            </div>
        `;
    }
}

function renderStudyInterface() {
    document.getElementById('studyTab').innerHTML = `
        <div class="study-interface">
            <div class="study-header">
                <h2>Studying Deck</h2>
                <button onclick="backToDecks()" class="secondary-btn">
                    <span class="material-icons">arrow_back</span> Back to Decks
                </button>
            </div>
            <div class="study-progress">
                <div class="progress-text">
                    Card <span id="currentCardNum"></span> of <span id="totalCards"></span>
                </div>
                <div class="progress-bar">
                    <div id="progressFill"></div>
                </div>
            </div>
            <div class="flashcard" id="currentCard">
                <div class="card-content">
                    <div id="questionContent"></div>
                    <div id="answerContent" style="display: none;"></div>
                </div>
                <div class="card-actions">
                    <button onclick="showAnswer()" id="showAnswerBtn" class="primary-btn">Show Answer</button>
                    <button onclick="nextCard()" id="nextBtn" style="display: none;" class="primary-btn">Next Question</button>
                </div>
            </div>
        </div>
    `;
}

function showCurrentCard() {
    if (!studySession || !studySession.cards) return;

    const card = studySession.cards[studySession.currentIndex];
    const questionEl = document.getElementById('questionContent');
    const answerEl = document.getElementById('answerContent');
    
    if (questionEl && answerEl) {
        questionEl.innerHTML = card.question;
        answerEl.innerHTML = card.answer;
        answerEl.style.display = 'none';
        isAnswerShown = false;  // Reset the answer shown flag
        
        document.getElementById('showAnswerBtn').style.display = 'block';
        
        // Update progress
        document.getElementById('currentCardNum').textContent = studySession.currentIndex + 1;
        document.getElementById('totalCards').textContent = studySession.totalCards;
        
        const progress = ((studySession.currentIndex + 1) / studySession.totalCards) * 100;
        document.getElementById('progressFill').style.width = `${progress}%`;
    }
}

async function showAnswer() {
    if (!studySession || studySession.currentIndex >= studySession.cards.length) return;
    
    const answerEl = document.getElementById('answerContent');
    const showAnswerBtn = document.getElementById('showAnswerBtn');
    const nextBtn = document.getElementById('nextBtn');
    
    if (!answerEl || !showAnswerBtn || !nextBtn) {
        console.error('Required elements not found');
        return;
    }
    
    // Show the answer
    answerEl.style.display = 'block';
    showAnswerBtn.style.display = 'none';
    nextBtn.style.display = 'block';
    isAnswerShown = true;

    // Get time of day
    const hour = new Date().getHours();
    let timeOfDay;
    if (hour >= 5 && hour < 12) timeOfDay = 'Morning';
    else if (hour >= 12 && hour < 17) timeOfDay = 'Afternoon';
    else if (hour >= 17 && hour < 21) timeOfDay = 'Evening';
    else timeOfDay = 'Night';

    // Calculate study duration (assuming average of 30 seconds per card)
    const studyDuration = 30;

    // Record the review
    try {
        console.log('Recording review for card:', studySession.cards[studySession.currentIndex].id);
        const response = await fetch(`${API_URL}/reviews`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': jwtToken
            },
            body: JSON.stringify({
                flashcard_id: studySession.cards[studySession.currentIndex].id,
                review_date: new Date().toISOString(),
                time_of_day: timeOfDay,
                study_duration: studyDuration
            })
        });

        const responseText = await response.text();
        console.log('Review response:', response.status, responseText);

        if (!response.ok) {
            throw new Error(`Failed to record review: ${response.status} ${responseText}`);
        }

        // Update profile statistics
        try {
            const statsResponse = await fetch(`${API_URL}/user/stats/update`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': jwtToken
                },
                body: JSON.stringify({
                    study_duration: studyDuration,
                    cards_studied: 1,
                    time_of_day: timeOfDay
                })
            });

            if (!statsResponse.ok) {
                console.error('Failed to update user statistics');
            }

            // Refresh dashboard data
            await refreshDashboardData();
        } catch (error) {
            console.error('Error updating user statistics:', error);
        }
    } catch (error) {
        console.error('Error recording review:', error);
        showMessage('Failed to record review: ' + error.message, 'error');
    }
}

function nextCard() {
    if (!studySession) return;
    
    studySession.currentIndex++;
    if (studySession.currentIndex >= studySession.totalCards) {
        // Study session complete
        document.getElementById('studyTab').innerHTML = `
        <div class="study-complete">
                <h3>Deck Complete!</h3>
                <p>You've studied all cards in this deck.</p>
                <button onclick="backToDecks()" class="primary-btn">Back to Decks</button>
                <button onclick="restartDeck()" class="secondary-btn">Study Again</button>
        </div>
    `;
        currentStudyMode = false; // Reset study mode when complete
    } else {
        showCurrentCard();
        isAnswerShown = false;
    }
}

function backToDecks() {
    studySession = null;
    currentStudyMode = false;  // Set to false when going back to decks
    loadDecks();
}

function restartDeck() {
    if (studySession) {
        studySession.currentIndex = 0;
        studySession.cards = [...studySession.cards].sort(() => Math.random() - 0.5);
        renderStudyInterface();
        showCurrentCard();
    }
}

// Card Management Functions
async function showAddCardModal(deckId) {
    currentDeckId = deckId;
    const modal = document.getElementById('cardModal');
    const form = document.getElementById('cardForm');
    
    if (form) {
        form.reset();
        if (window.tinymce) {
            tinymce.get('questionEditor')?.setContent('');
            tinymce.get('answerEditor')?.setContent('');
        }
    }
    
    modal.style.display = 'block';
}

async function saveCard() {
    try {
        const form = document.getElementById('cardForm');
        const isEditMode = form?.dataset.mode === 'edit';
        const cardId = form?.dataset.cardId;
        
        if (!currentDeckId) {
            throw new Error('No deck selected');
        }

        const question = tinymce.get('questionEditor')?.getContent() || document.getElementById('questionInput')?.value;
        const answer = tinymce.get('answerEditor')?.getContent() || document.getElementById('answerInput')?.value;

        if (!question || !answer) {
            throw new Error('Please fill in both question and answer');
        }

        // Prepare request data
        const requestData = {
            deck_id: parseInt(currentDeckId, 10),
            question: question,
            answer: answer
        };

        // Log the request details for debugging
        console.log('Saving card:', {
            isEditMode,
            cardId,
            currentDeckId,
            requestData
        });

        const url = isEditMode 
            ? `${API_URL}/flashcards/${cardId}`
            : `${API_URL}/flashcards`;
            
        const method = isEditMode ? 'PUT' : 'POST';

        const response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': jwtToken
            },
            body: JSON.stringify(requestData)
        });

        // Log the response for debugging
        console.log('Server response:', {
            status: response.status,
            statusText: response.statusText
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to save card');
        }

        // Reset form and close modal
        document.getElementById('cardModal').style.display = 'none';
        form.reset();
        form.dataset.mode = 'add';
        delete form.dataset.cardId;

        // Clear TinyMCE editors
        if (window.tinymce) {
            tinymce.get('questionEditor')?.setContent('');
            tinymce.get('answerEditor')?.setContent('');
        }

        // Refresh the deck view
        await Promise.all([
            loadDeckCards(currentDeckId),
            loadDecksForEditing(),
            loadDecks()
        ]);

        showMessage(isEditMode ? 'Card updated successfully!' : 'Card saved successfully!', 'success');
    } catch (error) {
        console.error('Error saving card:', error);
        showMessage(error.message || 'Failed to save card. Please try again.', 'error');
    }
}

function toggleDeck(deckId) {
    const content = document.getElementById(`deck-${deckId}`);
    content.classList.toggle('open');
    
    if (content.classList.contains('open') && !content.dataset.loaded) {
        loadDeckCards(deckId);
        content.dataset.loaded = 'true';
    }
}

async function loadDeckCards(deckId) {
    try {
        // Validate deckId
        const validDeckId = parseInt(deckId, 10);
        if (!validDeckId || isNaN(validDeckId)) {
            throw new Error('Invalid deck ID');
        }

        const response = await fetch(`${API_URL}/flashcards?deck_id=${validDeckId}`, {
            headers: { 'Authorization': jwtToken }
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to load cards');
        }

        const cards = await response.json();
        const cardList = document.getElementById(`cards-${validDeckId}`);
        
        if (!cardList) {
            console.error('Card list container not found for deck:', validDeckId);
            return;
        }

        if (!Array.isArray(cards) || cards.length === 0) {
            cardList.innerHTML = '<p class="no-cards">No cards in this deck yet.</p>';
            return;
        }

        cardList.innerHTML = cards.map(card => `
            <div class="card-item" data-card-id="${card.id}">
                <div class="card-preview">
                    <div class="question">${card.question || ''}</div>
                    <div class="answer">${card.answer || ''}</div>
                </div>
                <div class="card-actions">
                    <button onclick="editCard(${card.id})" class="icon-btn">
                        <span class="material-icons">edit</span>
                    </button>
                    <button onclick="deleteCard(${card.id})" class="icon-btn">
                        <span class="material-icons">delete</span>
                    </button>
                </div>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading cards:', error);
        const cardList = document.getElementById(`cards-${deckId}`);
        if (cardList) {
            cardList.innerHTML = `<p class="error">Error loading cards: ${error.message}</p>`;
        }
        showMessage('Failed to load cards: ' + error.message, 'error');
    }
}

// Helper Functions
function truncate(text, length = 50) {
    const stripped = text.replace(/<[^>]*>/g, '');
    return stripped.length > length ? stripped.substring(0, length) + '...' : stripped;
}

function escapeHtml(unsafe) {
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function formatDate(date) {
    return new Date(date).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

// Error Handling
function showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = message;
    
    document.querySelector('.container').prepend(errorDiv);
    
    setTimeout(() => {
        errorDiv.remove();
    }, 5000);
}

// Edit deck name
async function editDeckName(deckId, currentName) {
    const newName = prompt('Enter new deck name:', currentName);
    if (!newName || newName === currentName) return;

    try {
        const response = await fetch(`${API_URL}/decks/${deckId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': jwtToken
            },
            body: JSON.stringify({ name: newName })
        });

        if (response.ok) {
            loadDecksForEditing();
        } else {
            throw new Error('Failed to update deck name');
        }
    } catch (error) {
        console.error('Error updating deck:', error);
        alert('Failed to update deck name');
    }
}

// Delete deck
async function deleteDeck(deckId) {
    if (!confirm('Are you sure you want to delete this deck? This will delete all cards in the deck.')) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/decks/${deckId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': jwtToken
            }
        });

        if (response.ok) {
            loadDecksForEditing();
        } else {
            throw new Error('Failed to delete deck');
        }
    } catch (error) {
        console.error('Error deleting deck:', error);
        alert('Failed to delete deck');
    }
}

// Card Management Functions
async function editCard(cardId) {
    try {
        // Validate cardId
        const validCardId = parseInt(cardId, 10);
        if (!validCardId || isNaN(validCardId)) {
            throw new Error('Invalid card ID');
        }

        // Fetch the card details
        const response = await fetch(`${API_URL}/flashcards/${validCardId}`, {
            headers: { 'Authorization': jwtToken }
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to fetch card details');
        }
        
        const card = await response.json();
        
        // Ensure we have a valid deck_id
        const validDeckId = parseInt(card.deck_id, 10);
        if (!validDeckId || isNaN(validDeckId)) {
            throw new Error('Invalid deck ID for card');
        }
        
        // Store the current deck and card IDs
        currentDeckId = validDeckId;
        currentCardId = validCardId;
        
        // Update modal title and show it
        const modalTitle = document.getElementById('modalTitle');
        if (modalTitle) {
            modalTitle.textContent = 'Edit Card';
        }
        
        const modal = document.getElementById('cardModal');
        if (modal) {
            modal.style.display = 'block';
        }
        
        // Set content in TinyMCE editors if they exist
        if (window.tinymce) {
            const questionEditor = tinymce.get('questionEditor');
            const answerEditor = tinymce.get('answerEditor');
            
            if (questionEditor && card.question) {
                questionEditor.setContent(card.question);
            } else {
                console.error('Question editor not found or no question content');
            }
            
            if (answerEditor && card.answer) {
                answerEditor.setContent(card.answer);
            } else {
                console.error('Answer editor not found or no answer content');
            }
        } else {
            console.error('TinyMCE not initialized');
        }
        
        // Update the form to handle edit mode
        const form = document.getElementById('cardForm');
        if (form) {
            form.dataset.mode = 'edit';
            form.dataset.cardId = validCardId;
        }
    } catch (error) {
        console.error('Error loading card:', error);
        showMessage('Failed to load card for editing: ' + error.message, 'error');
        
        // Close the modal if there's an error
        const modal = document.getElementById('cardModal');
        if (modal) {
            modal.style.display = 'none';
        }
    }
}

async function deleteCard(cardId) {
    if (!confirm('Are you sure you want to delete this card?')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/flashcards/${cardId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': jwtToken
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to delete card');
        }

        // Remove the card element from the DOM
        const cardElement = document.querySelector(`[data-card-id="${cardId}"]`);
        if (cardElement) {
            cardElement.remove();
        }

        // Refresh both views
        await Promise.all([
            loadDeckCards(currentDeckId),
            loadDecksForEditing(),
            loadDecks()
        ]);
        
        showMessage('Card deleted successfully', 'success');
    } catch (error) {
        console.error('Error deleting card:', error);
        showMessage(error.message || 'Failed to delete card. Please try again.', 'error');
    }
}

// Add this helper function for showing messages
function showMessage(message, type = 'info') {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    messageDiv.textContent = message;
    
    document.querySelector('.container').prepend(messageDiv);
    
    setTimeout(() => {
        messageDiv.remove();
    }, 3000);
}

// Add this function to periodically refresh profile data
function setupProfileRefresh() {
    // Refresh profile data every minute
    setInterval(async () => {
        const profileBtn = document.getElementById('userProfileBtn');
        if (profileBtn && document.querySelector('.modal')) {
            try {
                const response = await fetch(`${API_URL}/api/user/profile`, {
                    headers: {
                        'Authorization': jwtToken,
                        'Accept': 'application/json'
                    }
                });

                if (response.ok) {
                    const data = await response.json();
                    updateProfileContent(data);
                }
            } catch (error) {
                console.error('Error refreshing profile:', error);
            }
        }
    }, 60000);
}

// Add this function to update profile content
function updateProfileContent(data) {
    const profileContent = document.querySelector('#profileContent');
    if (profileContent) {
        profileContent.innerHTML = `
            <div class="profile-info" style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px;">
                <div class="info-item" style="padding: 20px; background: #1E1E2E; border-radius: 10px; border: 1px solid #45475A;">
                    <p style="font-weight: bold; margin-bottom: 10px; color: #89B4FA;">Username</p>
                    <p style="color: #CDD6F4;">${data.username || 'N/A'}</p>
                </div>
                <div class="info-item" style="padding: 20px; background: #1E1E2E; border-radius: 10px; border: 1px solid #45475A;">
                    <p style="font-weight: bold; margin-bottom: 10px; color: #89B4FA;">Email</p>
                    <p style="color: #CDD6F4;">${data.email || 'N/A'}</p>
                </div>
                <div class="info-item" style="padding: 20px; background: #1E1E2E; border-radius: 10px; border: 1px solid #45475A;">
                    <p style="font-weight: bold; margin-bottom: 10px; color: #89B4FA;">Member Since</p>
                    <p style="color: #CDD6F4;">${data.join_date ? new Date(data.join_date).toLocaleDateString() : 'N/A'}</p>
                </div>
                <div class="info-item" style="padding: 20px; background: #1E1E2E; border-radius: 10px; border: 1px solid #45475A;">
                    <p style="font-weight: bold; margin-bottom: 10px; color: #89B4FA;">Total Study Time</p>
                    <p style="color: #CDD6F4;">${formatStudyTime(data.total_study_time) || '0 mins'}</p>
                </div>
                <div class="info-item" style="padding: 20px; background: #1E1E2E; border-radius: 10px; border: 1px solid #45475A;">
                    <p style="font-weight: bold; margin-bottom: 10px; color: #89B4FA;">Cards Created</p>
                    <p style="color: #CDD6F4;">${data.cards_created || 0}</p>
                </div>
                <div class="info-item" style="padding: 20px; background: #1E1E2E; border-radius: 10px; border: 1px solid #45475A;">
                    <p style="font-weight: bold; margin-bottom: 10px; color: #89B4FA;">Current Streak</p>
                    <p style="color: #CDD6F4;">${data.current_streak || 0} days</p>
                </div>
            </div>
        `;
    }
}

// Add this function to refresh dashboard data
async function refreshDashboardData() {
    try {
        // Refresh review history chart
        const reviewStatsBtn = document.getElementById('reviewStatsBtn');
        if (reviewStatsBtn) {
            reviewStatsBtn.click();
        }

        // Refresh profile data
        const response = await fetch(`${API_URL}/user/profile`, {
            headers: {
                'Authorization': jwtToken,
                'Accept': 'application/json'
            }
        });

        if (response.ok) {
            const data = await response.json();
            updateProfileContent(data);
        }

        // Refresh activity list if it exists
        const activityList = document.querySelector('.activity-list');
        if (activityList) {
            const activityResponse = await fetch(`${API_URL}/user/activity`, {
                headers: {
                    'Authorization': jwtToken
                }
            });
            
            if (activityResponse.ok) {
                const activities = await activityResponse.json();
                updateActivityList(activities);
            }
        }
    } catch (error) {
        console.error('Error refreshing dashboard data:', error);
    }
}

// Add function to update activity list
function updateActivityList(activities) {
    const activityList = document.querySelector('.activity-list');
    if (!activityList) return;

    activityList.innerHTML = activities.map(activity => `
        <div class="activity-item">
            <div class="activity-info">
                <div class="activity-description">${activity.description}</div>
                <div class="activity-time">${formatDate(activity.timestamp)}</div>
            </div>
        </div>
    `).join('');
}

// Update the formatStudyTime function to handle null/undefined
function formatStudyTime(minutes) {
    if (!minutes) return '0 mins';
    
    if (minutes < 60) {
        return `${minutes} mins`;
    } else {
        const hours = Math.floor(minutes / 60);
        const remainingMinutes = minutes % 60;
        return remainingMinutes > 0 ? 
            `${hours}h ${remainingMinutes}m` : 
            `${hours}h`;
    }
}

// Add automatic refresh of dashboard data
function setupDashboardRefresh() {
    // Refresh dashboard data every 30 seconds if we're on the dashboard
    setInterval(async () => {
        const dashboardTab = document.getElementById('dashboardTab');
        if (dashboardTab && dashboardTab.classList.contains('active')) {
            await refreshDashboardData();
        }
    }, 30000);
} 