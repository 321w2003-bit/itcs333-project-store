<?php
declare(strict_types=1); #enable strict type chaking

$rest = $GLOBALS['__route']['rest'] ?? ''; #gets the endpoint path
$method = http_method(); #gets the HTTP request method
$pdo = db();  #connects to the DB


#FIND THR USER
function m1_find_user(PDO $pdo, string $username): ?array{
    $stmt = $pdo-> prepare(  # prepare a secure SQL query
        'SELECT id, username, password_hash, is_admin FROM users WHERE username =?'
    );

    $stmt->execute([$username]); #runs the query using the username
    $row = $stmt->fetch(); # fetch: retrieves the usser record
    return $row ?: null; # runs the user info if it found otherwise returns null


}

# PUBLIC USER DATA
function m1_public_user(array $u): array{ #returns only the public user info (id/name/admin status) "not passwoed hash"
    return[
        'id' => (int) $u['id'], 'username' => $u['username'] , 'is_admin' => (int)$u['is_admin']
    ];
}

# REGISTER
switch (true){
    case $method === 'POST' && $rest === '/register': {
        $b = json_body();  #read the json request body

        $username = trim((string) ($b['username'] ?? ''));  #gets the username/password trim: to remove the spaces
        $password = (string) ($b['password'] ?? '');

        $isAdmin = 0;   // Public registration creates regular user accounts only.

        $fields = [];  // Validate the registration fields.

        if ($username === ''){
            $fields['username'] = 'required';
        }

        if (mb_strlen ($username) > 50){
            $fields['username'] = 'must not exceed 50 characters';
        }

        if ($password === ''){
            $fields['password'] = 'required';
        }

        if ($fields){
            send_error(422, 'VALIDATION', ['fields' =>$fields]); #to returnt the error msg
        }

        if (m1_find_user($pdo, $username)){  # check that the username is not alredy exist
            send_error(409, 'USERNAME_TAKEN');
        }

        $id = db_insert_and_get_id($pdo, 'users', [  #hash the password using password_hash
            'username' => $username, 'password_hash'=> password_hash($password, PASSWORD_DEFAULT),
            'is_admin'=> $isAdmin
        ]);

        // Return the newly created user's public information.
        send_json(201,[ # to return the info as json
            'id'=> $id , 'username'=> $username, 'is_admin'=> $isAdmin
        ]);
    }

    #LOGIN:  Verify the user's credentials and start a session.
    case $method ==='POST' && $rest === '/login': {
        $b = json_body();
        // Find the account using the submitted username.
        $u = isset($b['username']) ? m1_find_user($pdo,(string)$b['username']) : null;

         // Reject the login if the username or password is incorrect.
        if(
            !$u || !password_verify(
                (string) ($b['password'] ?? ''), $u['password_hash']))
        {
            send_error(401,'INVALID_CREDENTIALS');

        }

        // Regenerate the session ID after successful login.
        session_regenerate_id(true);

        // Store the authenticated user's information in the session.
        $_SESSION['user_id'] = (int) $u['id'];
        $_SESSION['username'] = $u['username'];

        // Return public user information and the session token.
        send_json( 200,m1_public_user($u)+ ['token'=> session_id()] );
    }

    # LOG OUT: End the current user's session.
    case $method === 'POST' && $rest === '/logout':{
        $_SESSION = [];
        session_destroy();
        send_json(200,['ok'=> true]);
    }

    # CURRENT USER: Return information about the logged-in user.
    case $method === 'GET' && $rest === '/me':{
        if(empty($_SESSION['user_id'])){
            send_error(401, 'AUTH_REQUIRED');
        }

        // Retrieve the current user's information from the database.
        $stmt = $pdo-> prepare(
            'SELECT id, username, is_admin FROM users WHERE id=?'
        );

        $stmt->execute([(int)$_SESSION['user_id']]);

        $u = $stmt->fetch();

        // Reject the request if the user account no longer exists.
        if(!$u){
            send_error(401,'AUTH_REQUIRED');
        }

        // Return the current user's public information.
        send_json(200, m1_public_user($u));
    }

    // Return a 404 error for unsupported authentication endpoints.
    default: {
        send_error(404, 'NOT_FOUND');
    }

}

