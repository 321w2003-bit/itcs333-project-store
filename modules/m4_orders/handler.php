<?php
declare(strict_types=1);
/**
 * m4_orders handler — checkout + order history (contracts/orders.md)
 *
 *   POST /api/orders        checkout: cart -> order, decrement stock, clear cart
 *   GET  /api/orders        current user's order history
 *   GET  /api/orders/{id}   one order with items (owner or admin)
 *
 * Reads the cart and products tables directly (portable SQL only).
 */
$rest   = $GLOBALS['__route']['rest'] ?? '';
$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
$pdo    = db();

/** Logged-in user id, or 401. */
function m4_user_id(): int
{
    if (empty($_SESSION['user_id'])) {
        send_error(401, 'AUTH_REQUIRED');
    }
    return (int) $_SESSION['user_id'];
}

function m4_is_admin(PDO $pdo, int $uid): bool
{
    $stmt = $pdo->prepare('SELECT is_admin FROM users WHERE id = ?');
    $stmt->execute([$uid]);
    $row = $stmt->fetch();
    return $row && (int) $row['is_admin'] === 1;
}

/** Order row + its items in the contract's "Order shape". */
function m4_load_order(PDO $pdo, array $order): array
{
    $stmt = $pdo->prepare(
        'SELECT product_id, qty, unit_price FROM order_items WHERE order_id = ? ORDER BY id'
    );
    $stmt->execute([(int) $order['id']]);

    $items = [];
    foreach ($stmt->fetchAll() as $r) {
        $items[] = [
            'product_id' => (int) $r['product_id'],
            'qty'        => (int) $r['qty'],
            'unit_price' => (float) $r['unit_price'],
        ];
    }

    return [
        'id'         => (int) $order['id'],
        'user_id'    => (int) $order['user_id'],
        'total'      => (float) $order['total'],
        'created_at' => $order['created_at'],
        'items'      => $items,
    ];
}

/** POST /api/orders — checkout. */
function m4_checkout(PDO $pdo): void
{
    $uid = m4_user_id();

    // 1. Read the cart with current prices.
    $stmt = $pdo->prepare(
        'SELECT c.product_id, c.qty, p.price
         FROM cart_items c
         JOIN products p ON p.id = c.product_id
         WHERE c.user_id = ?
         ORDER BY c.id'
    );
    $stmt->execute([$uid]);
    $lines = $stmt->fetchAll();

    if (!$lines) {
        send_error(400, 'CART_EMPTY');
    }

    // 2. Everything below succeeds together or not at all.
    $pdo->beginTransaction();
    try {
        // Only decrement if enough stock is left; rowCount() = 0 means not enough.
        $takeStock = $pdo->prepare(
            'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?'
        );

        $total = 0.0;
        foreach ($lines as $l) {
            $qty = (int) $l['qty'];
            $pid = (int) $l['product_id'];

            $takeStock->execute([$qty, $pid, $qty]);
            if ($takeStock->rowCount() === 0) {
                $pdo->rollBack();
                send_error(409, 'INSUFFICIENT_STOCK', ['product_id' => $pid]);
            }
            $total += (float) $l['price'] * $qty;
        }
        $total = round($total, 2);

        // 3. Create the order and its items (price is frozen at purchase time).
        $createdAt = gmdate('Y-m-d\TH:i:s\Z');
        $orderId = db_insert_and_get_id($pdo, 'orders', [
            'user_id'    => $uid,
            'total'      => $total,
            'created_at' => $createdAt,
        ]);

        $addItem = $pdo->prepare(
            'INSERT INTO order_items (order_id, product_id, qty, unit_price) VALUES (?, ?, ?, ?)'
        );
        foreach ($lines as $l) {
            $addItem->execute([$orderId, (int) $l['product_id'], (int) $l['qty'], (float) $l['price']]);
        }

        // 4. Empty the cart.
        $pdo->prepare('DELETE FROM cart_items WHERE user_id = ?')->execute([$uid]);

        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    send_json(201, m4_load_order($pdo, [
        'id'         => $orderId,
        'user_id'    => $uid,
        'total'      => $total,
        'created_at' => $createdAt,
    ]));
}

/** GET /api/orders — history for the current user (newest first). */
function m4_history(PDO $pdo): void
{
    $uid = m4_user_id();

    $stmt = $pdo->prepare(
        'SELECT id, total, created_at FROM orders WHERE user_id = ? ORDER BY id DESC'
    );
    $stmt->execute([$uid]);

    $data = [];
    foreach ($stmt->fetchAll() as $o) {
        $data[] = [
            'id'         => (int) $o['id'],
            'total'      => (float) $o['total'],
            'created_at' => $o['created_at'],
        ];
    }
    send_json(200, ['data' => $data]);
}

/** GET /api/orders/{id} — one order; owner or admin only. */
function m4_detail(PDO $pdo, int $orderId): void
{
    $uid = m4_user_id();

    $stmt = $pdo->prepare('SELECT id, user_id, total, created_at FROM orders WHERE id = ?');
    $stmt->execute([$orderId]);
    $order = $stmt->fetch();

    if (!$order) {
        send_error(404, 'NOT_FOUND');
    }
    if ((int) $order['user_id'] !== $uid && !m4_is_admin($pdo, $uid)) {
        send_error(403, 'FORBIDDEN');
    }
    send_json(200, m4_load_order($pdo, $order));
}

// ---- Routing ---------------------------------------------------------------

if ($method === 'POST' && $rest === '') {
    m4_checkout($pdo);
} elseif ($method === 'GET' && $rest === '') {
    m4_history($pdo);
} elseif ($method === 'GET' && preg_match('#^/(\d+)$#', $rest, $m)) {
    m4_detail($pdo, (int) $m[1]);
}

send_error(404, 'NOT_FOUND');