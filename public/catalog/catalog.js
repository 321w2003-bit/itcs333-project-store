const CATALOG_API = '/api/catalog';

async function getJson(path) {
    const result = await apiFetch(CATALOG_API + path);

    if (result instanceof Response) {
        if (!result.ok) throw new Error('Request failed: ' + result.status);
        return result.json();
    }

    if (!result || result.error) throw new Error('Request failed');
    return result;
}

function addText(parent, tag, text) {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.appendChild(el);
    return el;
}

const message = document.getElementById('message');
const stockText = (n) => (n > 0 ? n + ' in stock' : 'Out of stock');

const list = document.getElementById('products');

if (list) {
    const search = document.getElementById('search');
    const category = document.getElementById('category');
    let latest = 0;

    async function loadProducts() {
        const request = ++latest;
        const params = new URLSearchParams();

        if (search.value.trim()) params.set('q', search.value.trim());
        if (category.value) params.set('category_id', category.value);

        const query = params.toString();

        try {
            const { data } = await getJson(
                '/products' + (query ? '?' + query : '')
            );

            if (request !== latest) return;

            list.replaceChildren();

            for (const p of data) {
                const item = addText(list, 'li', '');
                item.className = 'card';

                const link = addText(
                    addText(item, 'h2', ''),
                    'a',
                    p.name
                );

                link.href = 'product.html?id=' + p.id;

                addText(item, 'p', 'Price: ' + p.price.toFixed(2));
                addText(item, 'p', stockText(p.stock));
            }

            message.textContent = data.length
                ? ''
                : 'No products found. Try another search or category.';

        } catch (error) {
            if (request !== latest) return;

            list.replaceChildren();
            message.textContent = 'Could not load products. Please try again.';
            console.error(error);
        }
    }

    async function loadCategories() {
        try {
            const { data } = await getJson('/categories');

            for (const c of data) {
                category.add(new Option(c.name, c.id));
            }
        } catch (error) {
            console.error(error);
        }
    }

    search.addEventListener('input', loadProducts);
    category.addEventListener('change', loadProducts);

    loadCategories();
    loadProducts();
}

const detail = document.getElementById('detail');

if (detail) {
    const id = new URLSearchParams(location.search).get('id');
    const message = document.getElementById('message');
    const icon = document.getElementById('product-icon');
    const info = document.getElementById('product-info');

    const productIcons = {
        'notebook': '📓',
        'pen': '🖊️',
        'usb drive 32gb': '💾',
        'web development book': '📘',
        'headphones': '🎧'
    };

    (async () => {
        try {
            if (!/^\d+$/.test(id || '')) throw new Error('Bad id');

            const p = await getJson('/products/' + id);

            const productIcons = {
                'notebook': '📓',
                'pen': '🖊️',
                'usb drive 32gb': '💾',
                'web development book': '📘',
                'headphones': '🎧'
            };

            icon.textContent = productIcons[p.name.toLowerCase()] || '🛍️';

            addText(info, 'h2', p.name);
            addText(info, 'p', 'Price: $' + Number(p.price).toFixed(2));
            addText(info, 'p', stockText(p.stock));

            const quantityLabel = document.createElement('label');
            quantityLabel.textContent = 'Quantity: ';

            const quantity = document.createElement('input');
            quantity.type = 'number';
            quantity.min = '1';
            quantity.value = '1';
            quantity.max = String(p.stock);
            quantity.className = 'product-quantity';
            quantityLabel.appendChild(quantity);
            info.appendChild(quantityLabel);

            const addButton = document.createElement('button');
            addButton.type = 'button';
            addButton.className = 'add-cart-button';
            addButton.textContent = 'Add to Cart';
            addButton.disabled = Number(p.stock) < 1;
            info.appendChild(addButton);

            addButton.addEventListener('click', async () => {
                const qty = Number(quantity.value);

                if (!Number.isInteger(qty) || qty < 1 || qty > Number(p.stock)) {
                    message.textContent = 'Please enter a valid quantity.';
                    return;
                }

                addButton.disabled = true;
                addButton.textContent = 'Adding...';
                message.textContent = '';

                try {
                    const response = await apiFetch('/api/cart', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            product_id: Number(p.id),
                            qty: qty
                        })
                    });

                    if (!response) throw new Error('Cart service unavailable.');

                    if (response.status === 401) {
                        window.location.href = '../auth/login.html';
                        return;
                    }

                    if (!response.ok) {
                        const error = await response.json().catch(() => ({}));
                        throw new Error(error.error || 'Could not add product to cart.');
                    }

                    message.textContent = '✓ Product added to your cart successfully!';
                    message.style.color = '#15803d';
                } catch (error) {
                    message.textContent = error.message;
                    message.style.color = '#b91c1c';
                } finally {
                    addButton.disabled = false;
                    addButton.textContent = 'Add to Cart';
                }
            });

            detail.hidden = false;
            message.textContent = '';

        } catch (error) {
            message.textContent = 'Product not found or unavailable.';
            console.error(error);
        }
    })();
}


