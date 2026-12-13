
'use strict';

document.addEventListener('DOMContentLoaded', async () => {
  const header = document.createElement('header');
  header.className = 'site-header';

  header.innerHTML = `
    <h1><a href="/">Campus Marketplace</a></h1>
    <nav class="main-nav" aria-label="Main Navigation">
      <a href="/">Home</a>
      <a href="/catalog/products.html">Products</a>
      <a href="/cart/cart.html">Cart</a>
      <a href="/order/checkout.html">Checkout</a>
      <a href="/order/history.html">My Orders</a>
      <span id="account-links">Checking account...</span>
    </nav>
  `;

  document.body.insertBefore(header, document.body.firstChild);

  const accountLinks = header.querySelector('#account-links');

  try {
    const response = await fetch('/api/auth/me', {
      credentials: 'same-origin'
    });

    if (response.ok) {
      const user = await response.json();

      const welcome = document.createElement('span');
      welcome.textContent = `Welcome, ${user.username} `;

      const logout = document.createElement('button');
      logout.textContent = 'Logout';
      logout.type = 'button';

      logout.addEventListener('click', async () => {
        try {
          const result = await fetch('/api/auth/logout', {
            method: 'POST',
            credentials: 'same-origin'
          });

          if (result.ok) {
            window.location.href = '/auth/login.html';
          } else {
            alert('Logout failed. Please try again.');
          }
        } catch {
          alert('Unable to connect to the server.');
        }
      });

      accountLinks.replaceChildren(welcome, logout);
    } else {
      accountLinks.innerHTML = `
        <a href="/auth/login.html">Login</a>
        <a href="/auth/register.html">Register</a>
      `;
    }
  } catch {
    accountLinks.textContent = 'Unable to check login status.';
  }
});
