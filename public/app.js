'use strict';

function showBanner(message) {
    const banner = document.getElementById('error-banner');
    if (!banner) return;
    banner.textContent = message;
    banner.style.display = 'block';
}

function hideBanner() {
    const banner = document.getElementById('error-banner');
    if (banner) banner.style.display = 'none';
}

async function apiFetch(path, options) {
    try {
        const res = await fetch(path, {
            ...options,
            credentials: 'same-origin'
        });

        if (res.status === 503) {
            showBanner('A service is temporarily unavailable. Please try again.');
            return null;
        }

        return res;
    } catch (e) {
        showBanner('Unable to connect to the server.');
        return null;
    }
}

function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c]));
}

function getProductImage(name) {
    const key = String(name).toLowerCase();

    const images = {
        'notebook': 'https://images.unsplash.com/photo-1544816155-12df9643f363?w=700',
        'pen': 'https://images.unsplash.com/photo-1455390582262-044cdead277a?w=700',
        'usb drive 32gb': 'https://images.unsplash.com/photo-1625948515291-69613efd103f?w=700',
        'web development book': 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=700',
        'headphones': 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=700'
    };

    return images[key] || 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=700';
}


function getProductIcon(name) {
    const icons = {
        'notebook': '📓',
        'pen': '🖊️',
        'usb drive 32gb': '💾',
        'web development book': '📘',
        'headphones': '🎧'
    };

    return icons[String(name).toLowerCase()] || '🛍️';
}
async function loadProducts() {
    const list = document.getElementById('product-list');
    if (!list) return;

    const res = await apiFetch('/api/catalog/products');
    if (!res) return;

    try {
        const body = await res.json();

        if (!res.ok || !body.data) {
            throw new Error('Could not load products.');
        }

        list.innerHTML = body.data.map(p => `
            <article class="product-card">
                <a class="product-image-link" href="/catalog/product.html?id=${encodeURIComponent(p.id)}">
    <span class="product-card-icon" aria-hidden="true">${getProductIcon(p.name)}</span>
</a>
                <div class="product-card-content">
                    <span class="product-category-label">CAMPUS ESSENTIAL</span>
                    <h3>${escapeHtml(p.name)}</h3>
                    <div class="product-card-bottom">
                        <strong>$${Number(p.price).toFixed(2)}</strong>
                        <a class="details-button" href="/catalog/product.html?id=${encodeURIComponent(p.id)}">
                            View Details
                        </a>
                    </div>
                </div>
            </article>
        `).join('');

        hideBanner();
    } catch (error) {
        showBanner(error.message);
    }
}

document.addEventListener('DOMContentLoaded', loadProducts);

