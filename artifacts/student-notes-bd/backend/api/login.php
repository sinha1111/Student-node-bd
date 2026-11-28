<?php
/**
 * POST /api/login.php
 * Body: { "email": "...", "password": "..." }
 * Returns: { "success": true, "token": "...", "user": { id, name, email, role } }
 */
require_once __DIR__ . '/../config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
}

$body     = json_decode(file_get_contents('php://input'), true);
$email    = trim($body['email']    ?? '');
$password =      $body['password'] ?? '';

if (!$email || !$password) {
    jsonResponse(['success' => false, 'message' => 'Email and password are required'], 400);
}

try {
    $db = getDB();
    $stmt = $db->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password'])) {
        jsonResponse(['success' => false, 'message' => 'Invalid email or password'], 401);
    }

    // ── Seamless hash upgrade on login ───────────────────────────────────────
    // If stored hash uses an older algorithm (e.g. bcrypt) or weaker options,
    // transparently rehash with the current algorithm (Argon2ID) and save it.
    if (password_needs_rehash($user['password'], PASSWORD_ALGO, PASSWORD_OPTIONS)) {
        $newHash = password_hash($password, PASSWORD_ALGO, PASSWORD_OPTIONS);
        if ($newHash !== false) {
            $upd = $db->prepare('UPDATE users SET password = ? WHERE id = ?');
            $upd->execute([$newHash, $user['id']]);
        }
    }

    $token = createToken($user);
    unset($user['password']); // Never return password hash

    jsonResponse([
        'success' => true,
        'token'   => $token,
        'user'    => $user,
    ]);
} catch (Exception $e) {
    jsonResponse(['success' => false, 'message' => 'Server error: ' . $e->getMessage()], 500);
}
