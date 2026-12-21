
'use strict';

// Display success or error messages on the authentication pages.
function showAuthMessage(message, isError = true) {
    const messageElement = document.getElementById('auth-message');

     // Stop if the message element does not exist on the page.
    if (!messageElement) return;

    messageElement.textContent = message;
    messageElement.style.color = isError ? 'red' : 'green';
}

// Register a new userby sending the form data to the API.
async function registerUser(event) {
    // Prevent the form from refreshing the page.
    event.preventDefault();

    const form = event.currentTarget;
    const username = form.username.value.trim();
    const password = form.password.value;
    const confirmPassword = form["confirm-password"].value;

    if (password !== confirmPassword) {
        showAuthMessage('Passwords do not match.');
        return;
    }

    try {// Send the registration details to the backend.
        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();// Read the API response.

        if (!response.ok) {// Display an error if registration was unsuccessful.
            showAuthMessage(
                data.error?.code === 'USERNAME_TAKEN'
                    ? 'Username is already taken.'
                    : 'Registration failed. Please check your details.'
            );
            return;
        }

        showAuthMessage( // Show a success message and redirect to the login page.
            'Registration successful! Redirecting to login...',
            false
        );

        setTimeout(() => {
            window.location.href = 'login.html';
        }, 1500);

    } catch (error) { // Display a message if the server cannot be reached.
        showAuthMessage('Unable to connect to the server.');
    }
}

// Log in an existing user using the submitted credentials.
async function loginUser(event) {
    // Prevent the form from refreshing the page.
    event.preventDefault();

    const form = event.currentTarget;
    const username = form.username.value.trim();
    const password = form.password.value;
    try {// Send the login details to the backend API.
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json(); // Read the API response.

        if (!response.ok) {// Display an error if the login credentials are incorrect.
            showAuthMessage('Invalid username or password.');
            return;
        }

        // Show a success message and redirect to the home page.
        showAuthMessage('Login successful! Redirecting...', false);

        window.location.href = '../index.html';

    } catch (error) {  // Display a message if the server cannot be reached.
        showAuthMessage('Unable to connect to the server.');
    }
}

// Attach submit event listeners after the page content has loaded.
document.addEventListener('DOMContentLoaded', () => {
    const registerForm = document.getElementById('register-form');
    const loginForm = document.getElementById('login-form');

     // Connect the registration form to its handler.
    if (registerForm) {
        registerForm.addEventListener('submit', registerUser);
    }

    // Connect the login form to its handler.
    if (loginForm) {
        loginForm.addEventListener('submit', loginUser);
    }
});


