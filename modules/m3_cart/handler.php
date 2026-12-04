<?php
// <?php opens PHP code. PHP runs on the SERVER (backend), not in the browser. We use it here because
// validation, database access and security must happen where the user cannot tamper with them.
declare(strict_types=1);
// strict_types=1: PHP becomes strict about data types (an int stays an int), so type mistakes show up early.

/**
 * m3_cart handler. Contract: contracts/cart.md
 * This file is the whole cart module. The contract defines the requests and responses; we must not change it.
 */

$rest   = $GLOBALS['__route']['rest'] ?? '';
// The router (public/api.php) stores the rest of the URL here: '' for /api/cart, '/5' for /api/cart/5.
// ?? '' : use an empty string if the value is missing, instead of raising an error.

$method = http_method();
// http_method() is a provided helper (src/http.php). It returns GET, POST, PATCH or DELETE.

$pdo    = db();
// db() is a provided helper (src/db.php). It returns the database connection (PDO).
// We use PDO because it supports prepared statements.

/* ---------- helpers ---------- */

// Returns the logged-in user's id, or answers 401 if nobody is logged in.
function cart_user_id(): int
{
    if (empty($_SESSION['user_id'])) {
        // $_SESSION['user_id'] is set by module m1_auth at login (the auth contract says so).
        // empty() is true when the variable is missing or blank (lecture 4.1, validation cheat sheet).
        send_error(401, 'AUTH_REQUIRED');
        // send_error() is provided: it sends the JSON error and stops the script (exit). 401 = must log in.
    }
    return (int) $_SESSION['user_id'];
    // (int) casts to an integer so the return type is guaranteed (strict_types).
}

// Validates qty and returns it as an int, or answers 422 if it is invalid.
function cart_valid_qty(array $input): int
{
    if (!isset($input['qty']) || !is_numeric($input['qty']) || (int) $input['qty'] < 1) {
        // isset: was qty sent? | is_numeric: is it a number? | < 1: it must be 1 or more.
        // We validate on the server even though JS validates too, because JS can be bypassed
        // (lecture 4.3: "Why server validation?").
        send_error(422, 'VALIDATION', ['fields' => ['qty' => 'must be >= 1']]);
        // 422 = the data is invalid. The shape is exactly what the contract requires.
    }
    return (int) $input['qty'];
}

// Builds one cart line in the shape the contract requires.
function cart_line(int $id, int $productId, int $qty, $price): array
{
    $unit = (float) $price;
    // Cast the price to a float.
    return [
        'id'         => $id,
        'product_id' => $productId,
        'qty'        => $qty,
        'unit_price' => $unit,
        'subtotal'   => round($unit * $qty, 2),
        // subtotal = price x quantity. round(..., 2) keeps two decimal places (cents).
    ];
}

// Finds ONE line of THIS user's cart (joined with the product price), or null.
function cart_find_line(PDO $pdo, int $lineId, int $uid): ?array
{
    $stmt = $pdo->prepare(
        'SELECT c.id, c.product_id, c.qty, p.price
           FROM cart_items c
           JOIN products p ON p.id = c.product_id
          WHERE c.id = ? AND c.user_id = ?'
    );
    // prepare + ? placeholders = prepared statement. It prevents SQL injection (lecture 4.3).
    // JOIN: links the cart table to the products table so we can read the price (lecture 4.2).
    // AND c.user_id = ? : a user can never see or change another user's cart.
    $stmt->execute([$lineId, $uid]);
    // execute: runs the query and fills the ? placeholders in order.
    $row = $stmt->fetch();
    // fetch: gets the first row (or false if there is none).
    return $row ?: null;
    // Return null when no row was found.
}

/* ---------- routing ---------- */
// switch(true) is the same idea as switch($action) in lecture 4.3, but here we choose by HTTP method + path.

switch (true) {

    // GET /api/cart : show the cart with the total
    case $method === 'GET' && $rest === '':
        $uid  = cart_user_id();
        // First make sure the user is logged in.
        $stmt = $pdo->prepare(
            'SELECT c.id, c.product_id, c.qty, p.price
               FROM cart_items c
               JOIN products p ON p.id = c.product_id
              WHERE c.user_id = ?
              ORDER BY c.id'
        );
        // Get all lines of this user, ordered by id.
        $stmt->execute([$uid]);

        $lines = [];
        // An empty array that will hold the lines in their final shape.
        foreach ($stmt->fetchAll() as $r) {
            // fetchAll: every row. foreach: loop over them one by one (lecture 4.1, loops).
            $lines[] = cart_line((int) $r['id'], (int) $r['product_id'], (int) $r['qty'], $r['price']);
            // []= appends a new element to the end of the array.
        }
        $total = round(array_sum(array_column($lines, 'subtotal')), 2);
        // array_column: takes the subtotal of every line | array_sum: adds them | round: 2 decimals.
        send_json(200, ['data' => $lines, 'total' => $total]);
        // 200 = success. Reply with JSON in the contract's shape. send_json() exits, so no break is needed.

    // POST /api/cart : add a product to the cart
    case $method === 'POST' && $rest === '':
        $uid   = cart_user_id();
        $input = json_body();
        // json_body() is provided: it reads the JSON that JS sent in the request body and returns a PHP array.

        $productId = param_id(isset($input['product_id']) ? (string) $input['product_id'] : null);
        // param_id() is provided: returns a positive int, or null if the value is invalid.
        if ($productId === null) {
            send_error(422, 'VALIDATION', ['fields' => ['product_id' => 'required']]);
            // Missing or invalid product_id -> 422.
        }
        $qty = cart_valid_qty($input);
        // Validate the quantity with the helper above.

        $stmt = $pdo->prepare('SELECT id, price FROM products WHERE id = ?');
        $stmt->execute([$productId]);
        $product = $stmt->fetch();
        // Check that the product exists and read its price.
        if (!$product) {
            send_error(404, 'PRODUCT_NOT_FOUND');
            // 404 = the product was not found.
        }

        $id = db_insert_and_get_id($pdo, 'cart_items', [
            'user_id'    => $uid,
            'product_id' => $productId,
            'qty'        => $qty,
        ]);
        // db_insert_and_get_id(): provided helper. Inserts a row and returns its new id.
        // We use it instead of lastInsertId() because the project supports MySQL, SQLite and PgSQL.
        send_json(201, cart_line($id, $productId, $qty, $product['price']));
        // 201 = created. Reply with the new cart line.

    // PATCH /api/cart/{id} : change the quantity
    case $method === 'PATCH' && preg_match('#^/(\d+)$#', $rest, $m):
        // preg_match is a regular expression (see the regex tutorial). ^ start | / a slash |
        // (\d+) one or more digits, captured | $ end. We use # as the delimiter so we do not need to escape /.
        // The captured number ends up in $m[1].
        $uid = cart_user_id();
        $qty = cart_valid_qty(json_body());

        $line = cart_find_line($pdo, (int) $m[1], $uid);
        // Look for the line, but only if it belongs to this user.
        if ($line === null) {
            send_error(404, 'NOT_FOUND');
        }

        $pdo->prepare('UPDATE cart_items SET qty = ? WHERE id = ? AND user_id = ?')
            ->execute([$qty, $line['id'], $uid]);
        // UPDATE with a WHERE clause (lecture 4.2: without WHERE the whole table changes!) plus user_id for safety.
        send_json(200, cart_line((int) $line['id'], (int) $line['product_id'], $qty, $line['price']));

    // DELETE /api/cart/{id} : remove a line
    case $method === 'DELETE' && preg_match('#^/(\d+)$#', $rest, $m):
        $uid  = cart_user_id();
        $stmt = $pdo->prepare('DELETE FROM cart_items WHERE id = ? AND user_id = ?');
        $stmt->execute([(int) $m[1], $uid]);
        // DELETE with WHERE and user_id: we only delete this user's line.
        if ($stmt->rowCount() === 0) {
            send_error(404, 'NOT_FOUND');
            // rowCount: how many rows were deleted. Zero means the line does not exist or is not yours.
        }
        send_json(200, ['deleted' => true]);

    default:
        send_error(404, 'NOT_FOUND');
        // Any request that matches none of the cases above gets a 404.
}