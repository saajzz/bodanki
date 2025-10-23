// Keep only the login and register functions
// Remove all flashcard-related code

// API URL for your backend
const API_URL = 'http://localhost:5000/api';

// Wait for DOM to be fully loaded
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM loaded, initializing app...');
    
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const loginButton = document.getElementById('loginButton');
    const registerButton = document.getElementById('registerButton');
    const showRegisterLink = document.getElementById('showRegister');
    const showLoginLink = document.getElementById('showLogin');

    // Log found elements
    console.log('Found elements:', {
        loginForm: !!loginForm,
        registerForm: !!registerForm,
        loginButton: !!loginButton,
        registerButton: !!registerButton,
        showRegisterLink: !!showRegisterLink,
        showLoginLink: !!showLoginLink
    });

    // Form switching
    showRegisterLink?.addEventListener('click', function(e) {
        e.preventDefault();
        console.log('Switching to register form');
        loginForm.style.display = 'none';
        registerForm.style.display = 'block';
    });

    showLoginLink?.addEventListener('click', function(e) {
        e.preventDefault();
        console.log('Switching to login form');
        registerForm.style.display = 'none';
        loginForm.style.display = 'block';
    });

    // Login form submission
    loginForm?.addEventListener('submit', async function(e) {
        e.preventDefault();
        console.log('Login form submitted');
        const email = document.getElementById('loginEmail')?.value;
        const password = document.getElementById('loginPassword')?.value;
        await handleLogin(email, password);
    });

    // Register form submission
    registerForm?.addEventListener('submit', async function(e) {
        e.preventDefault();
        console.log('Register form submitted');
        const username = document.getElementById('registerUsername')?.value;
        const email = document.getElementById('registerEmail')?.value;
        const password = document.getElementById('registerPassword')?.value;
        await handleRegister(username, email, password);
    });

    // Button click handlers (backup for form submit)
    loginButton?.addEventListener('click', async function(e) {
        e.preventDefault();
        console.log('Login button clicked');
        const email = document.getElementById('loginEmail')?.value;
        const password = document.getElementById('loginPassword')?.value;
        await handleLogin(email, password);
    });

    registerButton?.addEventListener('click', async function(e) {
        e.preventDefault();
        console.log('Register button clicked');
        const username = document.getElementById('registerUsername')?.value;
        const email = document.getElementById('registerEmail')?.value;
        const password = document.getElementById('registerPassword')?.value;
        await handleRegister(username, email, password);
    });

    // Check server connection
    checkApiConnection();
});

// Check if API is reachable
async function checkApiConnection() {
    try {
        console.log('Checking API connection...');
        const response = await fetch(`${API_URL}/health`);
        const data = await response.json();
        console.log('API health check response:', data);
        
        if (!response.ok) throw new Error('Server not responding');
        console.log('API connection successful');
        return true;
    } catch (error) {
        console.error('API connection failed:', error);
        alert('Cannot connect to server. Please make sure the server is running.');
        return false;
    }
}

// Handle login
async function handleLogin(email, password) {
    console.log('Starting login process...');
    try {
        if (!email || !password) {
            console.log('Login validation failed: missing fields');
            alert('Please enter both email and password');
            return;
        }

        console.log('Sending login request...');
        const response = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, password })
        });

        console.log('Login response status:', response.status);
        const data = await response.json();
        console.log('Login response:', data);
        
        if (!response.ok) {
            throw new Error(data.error || 'Login failed');
        }

        console.log('Login successful, saving token');
        localStorage.setItem('token', data.token);
        window.location.href = 'decks.html';
    } catch (error) {
        console.error('Login error:', error);
        alert(error.message || 'Login failed. Please check your credentials.');
    }
}

// Handle registration
async function handleRegister(username, email, password) {
    console.log('Starting registration process...');
    try {
        if (!username || !email || !password) {
            console.log('Registration validation failed: missing fields');
            alert('Please fill in all fields');
            return;
        }

        console.log('Sending registration request...');
        const response = await fetch(`${API_URL}/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, email, password })
        });

        console.log('Registration response status:', response.status);
        const data = await response.json();
        console.log('Registration response:', data);
        
        if (!response.ok) {
            throw new Error(data.error || 'Registration failed');
        }

        console.log('Registration successful, switching to login form');
        alert('Registration successful! Please login.');
        document.getElementById('registerForm').style.display = 'none';
        document.getElementById('loginForm').style.display = 'block';
    } catch (error) {
        console.error('Registration error:', error);
        alert(error.message || 'Registration failed. Please try again.');
    }
}
