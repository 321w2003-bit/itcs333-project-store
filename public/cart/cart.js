'use strict';


// Show a red error message in the banner at the top of the page.
function showBanner(message) {
  const banner = document.querySelector('#error-banner');
  if (!banner) return;
  banner.textContent = message;
  banner.style.display = 'block';
}

// Hide the banner again.
function hideBanner() {
  const banner = document.querySelector('#error-banner');
  if (banner) banner.style.display = 'none';
}

// Convert special characters to safe HTML (protects against injected HTML/JS).
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

// fetch() wrapper: on 503 or network error show a banner and return null (never crash).
async function apiFetch(path, options) {
  try {
    const res = await fetch(path, options);
    if (res.status === 503) {
      showBanner('The cart service is temporarily unavailable (503).');
      return null;
    }
    return res;
  } catch (e) {
    showBanner('The cart service is unreachable.');
    return null;
  }
}



const CART_API = '/api/cart';
const LOGIN_PAGE = '../auth/login.html';

// Get the cart from the server and show it.
async function loadCart() {
  const res = await apiFetch(CART_API);
  if (!res) return;                          // service down, banner already shown

  if (res.status === 401) {                  // not logged in
    window.location.href = LOGIN_PAGE;
    return;
  }

  let body;
  try {
    body = await res.json();                 // turn the response into a JS object
  } catch (e) {
    showBanner('Could not read the cart from the server.');
    return;
  }

  if (!res.ok || !body.data) {               // error status, or no data in the response
    showBanner('Could not load the cart.');
    return;
  }

  hideBanner();
  renderCart(body.data, body.total);
}

// Draw the cart lines on the page, then attach the event listeners to the new buttons/inputs.
function renderCart(lines, total) {
  const list = document.querySelector('#cart-list');
  const totalEl = document.querySelector('#cart-total');

  if (lines.length === 0) {
    list.innerHTML = '<p>Your cart is empty.</p>';
    totalEl.textContent = '';
    return;
  }

  // data-action and data-id are read later using dataset (Chapter 3.2, Data Attributes)
  list.innerHTML = lines.map((l) => `
    <div class="card">
      <h3>Product #${escapeHtml(l.product_id)}</h3>
      <p>$${Number(l.unit_price).toFixed(2)} each</p>
      <label>Qty:
        <input type="number" min="1" value="${Number(l.qty)}"
               data-action="qty" data-id="${escapeHtml(l.id)}">
      </label>
      <button type="button" data-action="remove" data-id="${escapeHtml(l.id)}">Remove</button>
      <p>Subtotal: $${Number(l.subtotal).toFixed(2)}</p>
    </div>`).join('');

  totalEl.textContent = 'Total: $' + Number(total).toFixed(2);

  // The cards were just re-created, so the listeners must be added again every time.
  // Pass the function name WITHOUT () (method 3e from the lecture).
  const removeButtons = document.querySelectorAll('button[data-action="remove"]');
  removeButtons.forEach((btn) => btn.addEventListener('click', removeClicked));

  const qtyInputs = document.querySelectorAll('input[data-action="qty"]');
  qtyInputs.forEach((input) => input.addEventListener('change', qtyChanged));
}

// Send a PATCH or DELETE for one cart line, then reload the cart.
//   method  = 'PATCH' (change quantity) or 'DELETE' (remove)
//   payload = e.g. { qty: 3 } (only for PATCH)
async function changeLine(id, method, payload) {
  const options = { method: method };
  if (payload) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(payload);         // object -> JSON string
  }

  const res = await apiFetch(CART_API + '/' + id, options);
  if (!res) return;
  if (res.status === 401) {
    window.location.href = LOGIN_PAGE;
    return;
  }

  // Reload first, then show the error, so loadCart() does not hide it.
  await loadCart();
  if (!res.ok) {
    showBanner('Cart update failed. Please try again.');
  }
}



// Runs when a "Remove" button is clicked. e.target is the button that was clicked.
function removeClicked(e) {
  const id = e.target.dataset.id;
  changeLine(id, 'DELETE');
}

// Runs when a quantity box changes. e.target is the input.
async function qtyChanged(e) {
  const id = e.target.dataset.id;
  const qty = parseInt(e.target.value, 10);        // text -> whole number

  if (isNaN(qty) || qty < 1) {
    // Reload first (puts the old valid value back), then show the message.
    await loadCart();
    showBanner('Quantity must be at least 1.');
    return;
  }
  changeLine(id, 'PATCH', { qty: qty });
}

// Load the cart once the page is ready.
document.addEventListener('DOMContentLoaded', loadCart);
