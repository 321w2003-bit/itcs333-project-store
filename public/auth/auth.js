
'use strict';

// Display a message on the authentication page.
function showAuthMessage(message, isError = true) {
    const messageElement = document.getElementById('auth-message');

    if (!messageElement) return;

    messageElement.textContent = message;
    messageElement.style.color = isError ? 'red' : 'green';
}

// Register a new user.
async function registerUser(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const username = form.username.value.trim();
    const password = form.password.value;

    try {
        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (!response.ok) {
            showAuthMessage(
                data.error?.code === 'USERNAME_TAKEN'
                    ? 'Username is already taken.'
                    : 'Registration failed. Please check your details.'
            );
            return;
        }

        showAuthMessage(
            'Registration successful! Redirecting to login...',
            false
        );

        setTimeout(() => {
            window.location.href = 'login.html';
        }, 1500);

    } catch (error) {
        showAuthMessage('Unable to connect to the server.');
    }
}

// Log in an existing user.
async function loginUser(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const username = form.username.value.trim();
    const password = form.password.value;

    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (!response.ok) {
            showAuthMessage('Invalid username or password.');
            return;
        }

        showAuthMessage('Login successful! Redirecting...', false);

        window.location.href = '../index.html';

    } catch (error) {
        showAuthMessage('Unable to connect to the server.');
    }
}

// Attach form event listeners.
document.addEventListener('DOMContentLoaded', () => {
    const registerForm = document.getElementById('register-form');
    const loginForm = document.getElementById('login-form');

    if (registerForm) {
        registerForm.addEventListener('submit', registerUser);
    }

    if (loginForm) {
        loginForm.addEventListener('submit', loginUser);
    }
});
