// Getting DOM elements
const totalCardsElement = document.getElementById('totalCards');
const totalDecksElement = document.getElementById('totalDecks');
const dueTodayElement = document.getElementById('dueToday');
const masteredCardsElement = document.getElementById('masteredCards');
const activityList = document.getElementById('activityList');
const progressChartCanvas = document.getElementById('progressChart');
const reviewChartCanvas = document.getElementById('reviewChart');
const logoutBtn = document.getElementById('logoutBtn');
const userProfileBtn = document.getElementById('userProfile');
const reviewStatsBtn = document.getElementById('reviewStatsBtn');

// The user's JWT token
let jwtToken = localStorage.getItem('token');

// API URL for your backend
const API_URL = 'http://localhost:5000';

// Initialize charts
let progressChart, reviewChart;

function initializeCharts(progressChartCanvas, reviewChartCanvas) {
    if (!progressChartCanvas || !reviewChartCanvas) {
        console.error('Chart canvases not found');
        return;
    }

    try {
        // Progress Chart - Cards studied per day
        const progressCtx = progressChartCanvas.getContext('2d');
        progressChart = new Chart(progressCtx, {
            type: 'line',
            data: {
                labels: getLast7Days(),
                datasets: [{
                    label: 'Cards Studied',
                    data: [],
                    borderColor: '#89B4FA',
                    tension: 0.1,
                    fill: false
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'top',
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                }
            }
        });

        // Review Chart - Study time distribution
        const reviewCtx = reviewChartCanvas.getContext('2d');
        reviewChart = new Chart(reviewCtx, {
            type: 'bar',
            data: {
                labels: ['Morning', 'Afternoon', 'Evening', 'Night'],
                datasets: [{
                    label: 'Study Time Distribution',
                    data: [0, 0, 0, 0],
                    backgroundColor: [
                        '#89B4FA',
                        '#94E2D5',
                        '#A6E3A1',
                        '#FAB387'
                    ]
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'top',
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                }
            }
        });
    } catch (error) {
        console.error('Error initializing charts:', error);
    }
}

// Update charts with new data
function updateCharts(learningHistory, reviewRatings, progressChart, reviewChart) {
    if (!progressChart || !reviewChart) {
        console.error('Charts not initialized');
        return;
    }

    try {
        // Update progress chart
        const dates = learningHistory.map(item => new Date(item.date).toLocaleDateString('en-US', { weekday: 'short' }));
        const counts = learningHistory.map(item => item.count);
        
        progressChart.data.labels = dates;
        progressChart.data.datasets[0].data = counts;
        progressChart.update();

        // Update review chart
        const ratings = ['Morning', 'Afternoon', 'Evening', 'Night'];
        const ratingCounts = ratings.map(rating => {
            const found = reviewRatings.find(r => r.rating === rating);
            return found ? parseInt(found.count) : 0;
        });

        reviewChart.data.datasets[0].data = ratingCounts;
        reviewChart.update();
    } catch (error) {
        console.error('Error updating charts:', error);
    }
}

// Fetch statistics
async function fetchStatistics(jwtToken, elements) {
    try {
        console.log('Fetching statistics with token:', jwtToken);
        const response = await fetch(`${API_URL}/api/statistics`, {
            headers: {
                'Authorization': jwtToken,
                'Accept': 'application/json'
            }
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Failed to fetch statistics: ${response.status} ${errorText}`);
        }

        const stats = await response.json();
        console.log('Received statistics:', stats);
        
        // Update statistics if elements exist
        if (elements.totalCardsElement) elements.totalCardsElement.textContent = stats.totalCards || 0;
        if (elements.totalDecksElement) elements.totalDecksElement.textContent = stats.totalDecks || 0;
        if (elements.dueTodayElement) elements.dueTodayElement.textContent = stats.studiedToday || 0;
        if (elements.masteredCardsElement) elements.masteredCardsElement.textContent = stats.masteredCards || 0;

        // Update charts
        updateCharts(stats.learningHistory || [], stats.reviewRatings || [], elements.progressChart, elements.reviewChart);
    } catch (error) {
        console.error('Error fetching statistics:', error);
    }
}

// Fetch recent activity
async function fetchRecentActivity(jwtToken, activityList) {
    try {
        const response = await fetch(`${API_URL}/api/activity`, {
            headers: {
                'Authorization': jwtToken
            }
        });
        if (!response.ok) {
            throw new Error('Failed to fetch activity');
        }
        const activities = await response.json();
        activityList.innerHTML = ''; // Clear existing activities
        activities.forEach(activity => {
            const activityItem = document.createElement('div');
            activityItem.className = 'activity-item';
            activityItem.innerHTML = `
                <span class="activity-type ${activity.type}">${activity.type}</span>
                <span class="activity-desc">${activity.description}</span>
                <span class="activity-date">${new Date(activity.date).toLocaleDateString()}</span>
            `;
            activityList.appendChild(activityItem);
        });
    } catch (error) {
        console.error('Error fetching recent activity:', error);
    }
}

// Remove old event listeners
const oldEventListeners = [
    'createDeckBtn',
    'studyDueBtn',
    'reviewStatsBtn',
    'logoutBtn'
].forEach(id => {
    const element = document.getElementById(id);
    if (element) {
        element.replaceWith(element.cloneNode(true));
    }
});

// Add event listeners for navigation and actions
if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
    localStorage.removeItem('token');
    window.location.href = 'index.html';
});
}

if (userProfileBtn) {
    userProfileBtn.addEventListener('click', (e) => {
        e.preventDefault();
        showProfile(jwtToken);
    });
}

if (reviewStatsBtn) {
    reviewStatsBtn.addEventListener('click', (e) => {
        e.preventDefault();
        showStudyStats(jwtToken);
    });
}

// Initial setup
window.onload = async () => {
    if (!jwtToken) {
        console.log('No token found, redirecting to login');
        window.location.href = 'index.html';
        return;
    }

    try {
        console.log('Initializing dashboard...');
        initializeCharts(progressChartCanvas, reviewChartCanvas);
        await fetchStatistics(jwtToken, {
            totalCardsElement,
            totalDecksElement,
            dueTodayElement,
            masteredCardsElement,
            progressChart,
            reviewChart
        });
        await fetchRecentActivity(jwtToken, activityList);
        
        // Update dashboard every 30 seconds
        setInterval(() => fetchStatistics(jwtToken, {
            totalCardsElement,
            totalDecksElement,
            dueTodayElement,
            masteredCardsElement,
            progressChart,
            reviewChart
        }), 30000);
    } catch (error) {
        console.error('Error initializing dashboard:', error);
    }
};

// Function to get due cards (you'll need to implement this in your backend)
async function getDueCards() {
    // Placeholder for fetching due cards logic
    return []; // Return an array of due cards
}

// Function to start study mode (you'll need to implement this)
function startStudyMode(cards) {
    // Placeholder for starting study mode logic
    console.log('Starting study mode with cards:', cards);
}

// Get last 7 days for chart labels
function getLast7Days() {
    const days = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        days.push(d.toLocaleDateString('en-US', { weekday: 'short' }));
    }
    return days;
}

// Update statistics with animations
function updateStatWithAnimation(elementId, newValue) {
    const element = document.getElementById(elementId);
    const currentValue = parseInt(element.textContent);
    const increment = (newValue - currentValue) / 20;
    let current = currentValue;

    const animate = () => {
        current += increment;
        element.textContent = Math.round(current);
        if (increment > 0 && current < newValue || increment < 0 && current > newValue) {
            requestAnimationFrame(animate);
        } else {
            element.textContent = newValue;
        }
    };

    animate();
}

// Fetch and update all dashboard data
async function updateDashboard() {
    try {
        await Promise.all([
            fetchStatistics(),
            fetchRecentActivity()
        ]);
    } catch (error) {
        console.error('Error updating dashboard:', error);
    }
}

// Profile modal function
function showProfile(jwtToken) {
    console.log('Opening profile modal');
    const modalHtml = `
        <div class="modal" style="display: block; position: fixed; z-index: 1000; left: 0; top: 0; width: 100%; height: 100%; background-color: rgba(0,0,0,0.4); overflow-y: auto;">
            <div class="modal-content" style="background-color: #313244; margin: 5% auto; padding: 30px; border: none; width: 90%; max-width: 600px; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.2); color: #CDD6F4;">
                <span class="close" style="color: #CDD6F4; float: right; font-size: 28px; font-weight: bold; cursor: pointer; margin-top: -10px;">&times;</span>
                <h2 style="margin-bottom: 30px; color: #89B4FA; font-size: 24px;">User Profile</h2>
                <div id="profileContent" style="min-height: 200px;"></div>
            </div>
        </div>
    `;
    
    // Remove any existing modal
    const existingModal = document.querySelector('.modal');
    if (existingModal) {
        existingModal.remove();
    }
    
    // Add the new modal to the body
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
    const modal = document.querySelector('.modal');
    const closeBtn = modal.querySelector('.close');
    
    closeBtn.onclick = () => modal.remove();
    window.onclick = (event) => {
        if (event.target === modal) {
            modal.remove();
        }
    };

    fetchProfileData(modal, jwtToken);
}

// Fetch profile data
async function fetchProfileData(modal, jwtToken) {
    try {
        const response = await fetch(`${API_URL}/api/user/profile`, {
            headers: {
                'Authorization': jwtToken,
                'Accept': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error('Failed to fetch profile data');
        }

        const data = await response.json();
        console.log('Profile data:', data); // Add logging to debug
        const profileContent = modal.querySelector('#profileContent');
        
        if (!data) {
            throw new Error('No profile data received');
        }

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
    } catch (error) {
        console.error('Error fetching profile data:', error);
        const profileContent = modal.querySelector('#profileContent');
        profileContent.innerHTML = `
            <div style="text-align: center; padding: 20px; color: #F38BA8;">
                <p>Error loading profile data: ${error.message}</p>
                <p>Please try again later.</p>
            </div>
        `;
    }
}

// Helper function to format study time
function formatStudyTime(minutes) {
    if (!minutes) return '0 mins';
    if (minutes < 60) return `${minutes} mins`;
    const hours = Math.floor(minutes / 60);
    const remainingMins = minutes % 60;
    return `${hours}h ${remainingMins}m`;
}

// Study statistics modal function
function showStudyStats(jwtToken) {
    console.log('Opening study statistics modal');
    const modalHtml = `
        <div class="modal" style="display: block; position: fixed; z-index: 1000; left: 0; top: 0; width: 100%; height: 100%; background-color: rgba(0,0,0,0.4);">
            <div class="modal-content" style="background-color: white; margin: 15% auto; padding: 20px; border: 1px solid #888; width: 80%; max-width: 500px; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                <span class="close" style="color: #aaa; float: right; font-size: 28px; font-weight: bold; cursor: pointer;">&times;</span>
                <h2 style="margin-bottom: 20px;">Study Statistics</h2>
                <div id="studyStatsContent" style="min-height: 200px;">Loading...</div>
            </div>
        </div>
    `;
    
    // Remove any existing modal
    const existingModal = document.querySelector('.modal');
    if (existingModal) {
        existingModal.remove();
    }
    
    // Add the new modal to the body
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
    const modal = document.querySelector('.modal');
    const closeBtn = modal.querySelector('.close');
    
    closeBtn.onclick = () => modal.remove();
    window.onclick = (event) => {
        if (event.target === modal) {
            modal.remove();
        }
    };

    fetchStudyStats(modal, jwtToken);
}

// Fetch study statistics
async function fetchStudyStats(modal, jwtToken) {
    try {
        const response = await fetch(`${API_URL}/api/statistics`, {
            headers: {
                'Authorization': jwtToken,
                'Accept': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error('Failed to fetch study statistics');
        }

        const stats = await response.json();
        const content = modal.querySelector('#studyStatsContent');
        content.innerHTML = `
            <div class="stats-info" style="display: grid; gap: 15px;">
                <div class="stat-item" style="padding: 10px; background: #f5f5f5; border-radius: 5px;">
                    <p style="font-weight: bold; margin-bottom: 5px;">Total Reviews</p>
                    <p>${stats.totalReviews || 0}</p>
                </div>
                <div class="stat-item" style="padding: 10px; background: #f5f5f5; border-radius: 5px;">
                    <p style="font-weight: bold; margin-bottom: 5px;">Cards Studied Today</p>
                    <p>${stats.studiedToday || 0}</p>
                </div>
                <div class="stat-item" style="padding: 10px; background: #f5f5f5; border-radius: 5px;">
                    <p style="font-weight: bold; margin-bottom: 5px;">Mastered Cards</p>
                    <p>${stats.masteredCards || 0}</p>
                </div>
                <div class="stat-item" style="padding: 10px; background: #f5f5f5; border-radius: 5px;">
                    <p style="font-weight: bold; margin-bottom: 5px;">Current Streak</p>
                    <p>${stats.streak || 0} days</p>
                </div>
                <div class="stat-item" style="padding: 10px; background: #f5f5f5; border-radius: 5px;">
                    <p style="font-weight: bold; margin-bottom: 5px;">Average Cards Per Day</p>
                    <p>${calculateAverageCards(stats.learningHistory)}</p>
                </div>
            </div>
        `;
    } catch (error) {
        console.error('Error fetching study statistics:', error);
        const content = modal.querySelector('#studyStatsContent');
        content.innerHTML = `<p class="error" style="color: red;">Error loading study statistics</p>`;
    }
}

// Helper functions
function calculateAverageCards(history) {
    if (!history || history.length === 0) return 0;
    const total = history.reduce((sum, day) => sum + day.count, 0);
    return Math.round(total / history.length);
}

async function fetchDashboardStats() {
    try {
        const response = await fetch(`${API_URL}/user/stats`, {
            headers: {
                'Authorization': jwtToken
            }
        });

        if (!response.ok) {
            throw new Error('Failed to fetch statistics');
        }

        const data = await response.json();
        console.log('Dashboard stats:', data); // Debug log

        // Update statistics cards
        document.getElementById('totalCards').textContent = data.total_cards || 0;
        document.getElementById('totalDecks').textContent = data.total_decks || 0;
        document.getElementById('dueToday').textContent = data.cards_studied_today || 0;
        document.getElementById('masteredCards').textContent = data.mastered_cards || 0;

        // Update learning progress chart
        if (data.learning_history) {
            updateProgressChart(data.learning_history);
        }

        // Update review history chart
        if (data.review_distribution) {
            updateReviewChart(data.review_distribution);
        }

        // Update activity list
        if (data.recent_activity) {
            updateActivityList(data.recent_activity);
        }

    } catch (error) {
        console.error('Error fetching dashboard stats:', error);
        showMessage('Failed to load dashboard statistics', 'error');
    }
}

function updateProgressChart(data) {
    const ctx = document.getElementById('progressChart').getContext('2d');
    const dates = data.map(item => item.date);
    const counts = data.map(item => item.count);

    if (window.progressChart) {
        window.progressChart.destroy();
    }

    window.progressChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dates,
            datasets: [{
                label: 'Cards Studied',
                data: counts,
                borderColor: '#89B4FA',
                backgroundColor: 'rgba(137, 180, 250, 0.1)',
                tension: 0.4,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    }
                }
            }
        }
    });
}

function updateReviewChart(data) {
    const ctx = document.getElementById('reviewChart').getContext('2d');
    const timeSlots = ['Morning', 'Afternoon', 'Evening', 'Night'];
    const counts = timeSlots.map(slot => data[slot.toLowerCase()] || 0);

    if (window.reviewChart) {
        window.reviewChart.destroy();
    }

    window.reviewChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: timeSlots,
            datasets: [{
                data: counts,
                backgroundColor: [
                    '#F9E2AF',  // Morning
                    '#FAB387',  // Afternoon
                    '#CBA6F7',  // Evening
                    '#89B4FA'   // Night
                ]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    }
                }
            }
        }
    });
}

function updateActivityList(activities) {
    const activityList = document.getElementById('activityList');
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

// Format date for activity list
function formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (minutes < 60) {
        return `${minutes} minutes ago`;
    } else if (hours < 24) {
        return `${hours} hours ago`;
    } else {
        return `${days} days ago`;
    }
}

// Update profile content
function updateProfileContent(data) {
    const profileContent = document.querySelector('#profileContent');
    if (!profileContent) return;

    console.log('Profile data:', data); // Debug log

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

// Format study time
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

// Initialize dashboard
async function initializeDashboard() {
    try {
        await fetchDashboardStats();
        
        // Set up refresh interval
        setInterval(fetchDashboardStats, 30000); // Refresh every 30 seconds
        
        // Set up event listeners
        const reviewStatsBtn = document.getElementById('reviewStatsBtn');
        if (reviewStatsBtn) {
            reviewStatsBtn.addEventListener('click', fetchDashboardStats);
        }

        const userProfileBtn = document.getElementById('userProfile');
        if (userProfileBtn) {
            userProfileBtn.addEventListener('click', async () => {
                try {
                    const response = await fetch(`${API_URL}/user/profile`, {
                        headers: {
                            'Authorization': jwtToken
                        }
                    });

                    if (!response.ok) {
                        throw new Error('Failed to fetch profile data');
                    }

                    const data = await response.json();
                    console.log('Profile data:', data); // Debug log
                    showProfile(data);
                } catch (error) {
                    console.error('Error fetching profile:', error);
                    showMessage('Failed to load profile data', 'error');
                }
            });
        }
    } catch (error) {
        console.error('Error initializing dashboard:', error);
        showMessage('Failed to initialize dashboard', 'error');
    }
}

// Initialize when the page loads
document.addEventListener('DOMContentLoaded', initializeDashboard); 