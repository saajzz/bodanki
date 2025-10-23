class DeckOrganizer {
    constructor() {
        this.API_URL = window.location.hostname === 'localhost' ? 'http://localhost:5000' : '/api';
        this.jwtToken = localStorage.getItem('token');
        this.currentTags = new Set();
    }

    async initializeDeckManager() {
        const container = document.getElementById('deckContainer');
        container.innerHTML = `
            <div class="deck-manager">
                <div class="deck-filters">
                    <input type="text" id="deckSearch" placeholder="Search decks...">
                    <div class="tag-filters" id="tagFilters"></div>
                </div>
                <div class="deck-grid" id="deckGrid"></div>
                <div class="deck-actions">
                    <button id="createFolderBtn">Create Folder</button>
                    <button id="createDeckBtn">Create Deck</button>
                </div>
            </div>
        `;

        this.setupEventListeners();
        await this.loadDecks();
    }

    async loadDecks() {
        try {
            const response = await fetch(`${this.API_URL}/decks/organized`, {
                headers: { 'Authorization': this.jwtToken }
            });
            const decks = await response.json();
            this.renderDecks(decks);
            this.updateTagFilters(decks);
        } catch (error) {
            console.error('Error loading decks:', error);
        }
    }

    renderDecks(decks) {
        const deckGrid = document.getElementById('deckGrid');
        deckGrid.innerHTML = '';

        decks.forEach(deck => {
            const deckElement = document.createElement('div');
            deckElement.className = 'deck-card';
            deckElement.innerHTML = `
                <div class="deck-header">
                    <h3>${deck.name}</h3>
                    <div class="deck-menu">⋮</div>
                </div>
                <div class="deck-stats">
                    <span>${deck.total_cards} cards</span>
                    <span>${deck.due_cards} due</span>
                </div>
                <div class="deck-tags">
                    ${deck.tags.map(tag => `<span class="tag">${tag}</span>`).join('')}
                </div>
                <div class="deck-progress">
                    <div class="progress-bar">
                        <div class="progress" style="width: ${deck.mastery_percentage}%"></div>
                    </div>
                    <span>${Math.round(deck.mastery_percentage)}% mastered</span>
                </div>
            `;

            this.setupDeckActions(deckElement, deck);
            deckGrid.appendChild(deckElement);
        });
    }

    setupDeckActions(deckElement, deck) {
        const menu = deckElement.querySelector('.deck-menu');
        const menuItems = [
            { text: 'Study Now', action: () => this.studyDeck(deck.id) },
            { text: 'Edit', action: () => this.editDeck(deck.id) },
            { text: 'Move', action: () => this.moveDeck(deck.id) },
            { text: 'Delete', action: () => this.deleteDeck(deck.id) }
        ];

        menu.addEventListener('click', (e) => {
            e.stopPropagation();
            this.showContextMenu(e, menuItems);
        });

        deckElement.addEventListener('click', () => this.openDeck(deck.id));
    }

    showContextMenu(event, items) {
        const menu = document.createElement('div');
        menu.className = 'context-menu';
        items.forEach(item => {
            const menuItem = document.createElement('div');
            menuItem.className = 'menu-item';
            menuItem.textContent = item.text;
            menuItem.addEventListener('click', (e) => {
                e.stopPropagation();
                item.action();
                menu.remove();
            });
            menu.appendChild(menuItem);
        });

        document.body.appendChild(menu);
        menu.style.top = `${event.pageY}px`;
        menu.style.left = `${event.pageX}px`;

        document.addEventListener('click', () => menu.remove(), { once: true });
    }

    updateTagFilters(decks) {
        const tagFilters = document.getElementById('tagFilters');
        const allTags = new Set();
        decks.forEach(deck => deck.tags.forEach(tag => allTags.add(tag)));

        tagFilters.innerHTML = Array.from(allTags).map(tag => `
            <label class="tag-filter">
                <input type="checkbox" value="${tag}" 
                    ${this.currentTags.has(tag) ? 'checked' : ''}>
                ${tag}
            </label>
        `).join('');
    }

    setupEventListeners() {
        document.getElementById('deckSearch').addEventListener('input', (e) => {
            this.filterDecks(e.target.value);
        });

        document.getElementById('createFolderBtn').addEventListener('click', () => {
            this.createFolder();
        });

        document.getElementById('createDeckBtn').addEventListener('click', () => {
            this.createDeck();
        });

        document.getElementById('tagFilters').addEventListener('change', (e) => {
            if (e.target.type === 'checkbox') {
                if (e.target.checked) {
                    this.currentTags.add(e.target.value);
                } else {
                    this.currentTags.delete(e.target.value);
                }
                this.filterDecks();
            }
        });
    }

    // ... (implementation of other methods)
}

// Initialize the deck organizer
const deckOrganizer = new DeckOrganizer();
window.addEventListener('load', () => deckOrganizer.initializeDeckManager()); 