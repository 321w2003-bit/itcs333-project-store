<?php
declare(strict_types=1);



$rest = $GLOBALS['__route']['rest'] ?? '';
$method = http_method();
$pdo = db();


function m2_format_product(array $row): array
{
    return [
        'id' => (int) $row['id'],
        'category_id' => (int) $row['category_id'],
        'name' => $row['name'],
        'price' => (float) $row['price'],
        'stock' => (int) $row['stock']
    ];
}


if ($method === 'GET' && $rest === '/products') {

    $sql = 'SELECT id, category_id, name, price, stock
            FROM products WHERE 1=1';

    $params = [];

   
    if (isset($_GET['category_id']) &&
        $_GET['category_id'] !== '') {

        $sql .= ' AND category_id = ?';
        $params[] = (int) $_GET['category_id'];
    }

    
    if (isset($_GET['q']) && trim($_GET['q']) !== '') {

        $sql .= ' AND name LIKE ?';
        $params[] = '%' . trim($_GET['q']) . '%';
    }

    $sql .= ' ORDER BY id';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);

    $products = array_map(
        'm2_format_product',
        $stmt->fetchAll(PDO::FETCH_ASSOC)
    );

    send_json(200, ['data' => $products]);
}


if ($method === 'GET' &&
    preg_match('#^/products/([0-9]+)$#', $rest, $matches)) {

    $id = (int) $matches[1];

    $stmt = $pdo->prepare(
        'SELECT id, category_id, name, price, stock
         FROM products WHERE id = ?'
    );

    $stmt->execute([$id]);

    $product = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$product) {
        send_error(404, 'NOT_FOUND');
    }

    send_json(200, m2_format_product($product));
}


if ($method === 'GET' && $rest === '/categories') {

    $stmt = $pdo->query(
        'SELECT id, name FROM categories ORDER BY id'
    );

    send_json(200, [
        'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)
    ]);
}


send_error(404, 'NOT_FOUND');
