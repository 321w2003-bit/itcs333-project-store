
'use strict';

// Check whether a user is logged in.
async function checkUser() {
    const nav = document.getElementById('nav');
    if (!nav) return;

    try {
        const response = await fetch('/api/auth/me');

        if (response.ok) {
            const user = await response.json();

            nav.innerHTML = `
                <span>Welcome, ${escapeHtml(user.username)}</span>
                <button id="logout-button" type="button">
                    Logout
                </button>
            `;

            document.getElementById('logout-button')
                .addEventListener('click', logoutUser);

        } else {
            nav.innerHTML = `
                <a href="auth/login.html">Login</a> |
                <a href="auth/register.html">Register</a>
            `;
        }
    } catch (error) {
        nav.textContent = 'Unable to check login status.';
    }
}

// Log out the current user.
async function logoutUser() {
    try {
        const response = await fetch('/api/auth/logout', {
            method: 'POST'
        });

        if (response.ok) {
            window.location.href = 'auth/login.html';
        } else {
            showBanner('Logout failed. Please try again.');
        }
    } catch (error) {
        showBanner('Unable to connect to the server.');
    }
}

document.addEventListener('DOMContentLoaded', checkUser);
