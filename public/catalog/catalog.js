const CATALOG_API = '/api.php/catalog';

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
    detail.hidden = true;

    (async () => {
        try {
            if (!/^\d+$/.test(id || '')) throw new Error('Bad id');

            const p = await getJson('/products/' + id);

            addText(detail, 'h1', p.name);
            addText(detail, 'p', 'Price: ' + p.price.toFixed(2));
            addText(detail, 'p', stockText(p.stock));

            detail.hidden = false;
            message.textContent = '';

        } catch (error) {
            message.textContent = 'Product not found or unavailable.';
            console.error(error);
        }
    })();
}
