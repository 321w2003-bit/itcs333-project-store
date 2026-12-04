
'use strict';

// Check whether a user is logged in.
async function checkUser() {
    const nav = document.getElementById('nav');
    if (!nav) return;// Stop if the navigation element does not exist.

    try {// Request the current user's information from the API.
        const response = await fetch('/api/auth/me');

        if (response.ok) {
            // Read the logged-in user's information.
            const user = await response.json();

            // Display the username and logout button in the navigation bar.
            nav.innerHTML = `
                <span>Welcome, ${escapeHtml(user.username)}</span>
                <button id="logout-button" type="button">
                    Logout
                </button>
            `;

            // Attach the logout function to the button.
            document.getElementById('logout-button')
                .addEventListener('click', logoutUser);

        } else {
            // Display login and registration links for guests.
            nav.innerHTML = `
                <a href="auth/login.html">Login</a> |
                <a href="auth/register.html">Register</a>
            `;
        }
    } catch (error) {
        // Display a message if the login status cannot be checked.
        nav.textContent = 'Unable to check login status.';
    }
}

// Log out the current user and end the session.
async function logoutUser() {
    try {// Send a POST request to the logout endpoint.
        const response = await fetch('/api/auth/logout', {
            method: 'POST'
        });

        if (response.ok) {
            // Redirect to the login page after successful logout.
            window.location.href = 'auth/login.html';
        } else {
            // Display an error if the logout request fails.
            showBanner('Logout failed. Please try again.');
        }
    } catch (error) { // Display a message if the server cannot be reached.
        showBanner('Unable to connect to the server.');
    }
}

// Check the user's login status after the page has loaded.
document.addEventListener('DOMContentLoaded', checkUser);
