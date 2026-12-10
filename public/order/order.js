// m4_orders frontend: checkout, order history, order detail.
// Relies on apiFetch / showBanner / escapeHtml from ../app.js.
'use strict';

const productNames = {};

function money(n) {
  return '$' + Number(n).toFixed(2);
}

function formatDate(iso) {
  const d = new Date(iso);
  return isNaN(d) ? String(iso) : d.toLocaleString();
}

function showNotice(type, message) {
  const el = document.getElementById('notice');
  if (!el) return;
  el.className = 'notice ' + type;
  el.textContent = message;
  el.style.display = 'block';
}

function productLabel(id) {
  return productNames[id] || 'Product #' + id;
}

async function safeJson(res) {
  try {
    return await res.json();
  } catch (_) {
    return null;
  }
}

// Product names come from the catalog (m2). If it is down, fall back to ids.
async function loadProductNames() {
  const res = await apiFetch('/api/catalog/products');
  if (!res || !res.ok) return;
  const body = await safeJson(res);
  ((body && body.data) || []).forEach((p) => {
    productNames[p.id] = p.name;
  });
}

// Returns true when the user is logged in; otherwise tells them to log in.
function requireAuth(res) {
  if (res.status === 401) {
    showNotice('error', 'Please log in first to view this page.');
    return false;
  }
  return true;
}

/* ---------- Checkout page ---------- */

async function initCheckout() {
  const body = document.getElementById('cart-body');
  const totalEl = document.getElementById('cart-total');
  const btn = document.getElementById('place-order');

  await loadProductNames();
  const res = await apiFetch('/api/cart');
  if (!res) {
    if (btn) btn.disabled = true;
    return;
  }
  if (!requireAuth(res)) {
    if (btn) btn.disabled = true;
    return;
  }

  const cart = (await safeJson(res)) || {};
  const lines = cart.data || [];
  if (lines.length === 0) {
    body.innerHTML = '<tr><td colspan="4" class="muted">Your cart is empty.</td></tr>';
    totalEl.textContent = money(0);
    if (btn) btn.disabled = true;
    return;
  }

  body.innerHTML = lines.map((l) =>
    '<tr>' +
      '<td>' + escapeHtml(productLabel(l.product_id)) + '</td>' +
      '<td class="num">' + Number(l.qty) + '</td>' +
      '<td class="num">' + money(l.unit_price) + '</td>' +
      '<td class="num">' + money(l.subtotal) + '</td>' +
    '</tr>'
  ).join('');
  totalEl.textContent = money(cart.total || 0);

  if (btn) {
    btn.disabled = false;
    btn.addEventListener('click', placeOrder);
  }
}

async function placeOrder() {
  const btn = document.getElementById('place-order');
  if (btn) btn.disabled = true;

  const res = await apiFetch('/api/orders', { method: 'POST' });
  if (!res) {
    if (btn) btn.disabled = false;
    return;
  }

  const data = (await safeJson(res)) || {};

  if (res.status === 201) {
    showNotice('success', 'Order #' + data.id + ' placed. Total ' + money(data.total) + '.');
    setTimeout(() => {
      window.location.href = 'detail.html?id=' + encodeURIComponent(data.id);
    }, 1200);
    return;
  }

  if (res.status === 409) {
    showNotice(
      'error',
      'Not enough stock for ' + productLabel(data.product_id) + '. Please lower the quantity in your cart.'
    );
  } else if (res.status === 400) {
    showNotice('error', 'Your cart is empty.');
  } else if (res.status === 401) {
    showNotice('error', 'Please log in to place an order.');
  } else {
    showNotice('error', 'Could not place the order. Please try again.');
  }

  if (btn) btn.disabled = false;
}

/* ---------- Order history page ---------- */

async function initHistory() {
  const body = document.getElementById('orders-body');

  const res = await apiFetch('/api/orders');
  if (!res) return;
  if (!requireAuth(res)) return;

  const parsed = await safeJson(res);
  const data = (parsed && parsed.data) || [];
  if (data.length === 0) {
    body.innerHTML = '<tr><td colspan="4" class="muted">You have no orders yet.</td></tr>';
    return;
  }

  body.innerHTML = data.map((o) =>
    '<tr>' +
      '<td>#' + Number(o.id) + '</td>' +
      '<td>' + escapeHtml(formatDate(o.created_at)) + '</td>' +
      '<td class="num">' + money(o.total) + '</td>' +
      '<td><a href="detail.html?id=' + encodeURIComponent(o.id) + '">View</a></td>' +
    '</tr>'
  ).join('');
}

/* ---------- Order detail page ---------- */

async function initDetail() {
  const id = new URLSearchParams(window.location.search).get('id');
  if (!id || !/^\d+$/.test(id)) {
    showNotice('error', 'No order selected.');
    return;
  }

  await loadProductNames();
  const res = await apiFetch('/api/orders/' + encodeURIComponent(id));
  if (!res) return;
  if (!requireAuth(res)) return;

  if (res.status === 404) {
    showNotice('error', 'Order not found.');
    return;
  }
  if (res.status === 403) {
    showNotice('error', 'You are not allowed to view this order.');
    return;
  }

  const o = await safeJson(res);
  if (!o) {
    showNotice('error', 'Could not load order details.');
    return;
  }

  document.getElementById('order-title').textContent = 'Order #' + Number(o.id);
  document.getElementById('order-date').textContent = formatDate(o.created_at);
  document.getElementById('order-total').textContent = money(o.total);

  document.getElementById('items-body').innerHTML = (o.items || []).map((i) =>
    '<tr>' +
      '<td>' + escapeHtml(productLabel(i.product_id)) + '</td>' +
      '<td class="num">' + Number(i.qty) + '</td>' +
      '<td class="num">' + money(i.unit_price) + '</td>' +
      '<td class="num">' + money(Number(i.qty) * Number(i.unit_price)) + '</td>' +
    '</tr>'
  ).join('');
}

document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page;
  if (page === 'checkout') initCheckout();
  else if (page === 'history') initHistory();
  else if (page === 'detail') initDetail();
});
