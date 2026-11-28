<?php
/**
 * POST /api/register.php
 * Body: { "name": "...", "email": "...", "password": "..." }
 * Registers a new user.
 */
require_once __DIR__ . '/../config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
}

$body = json_decode(file_get_contents('php://input'), true);
$name     = trim($body['name']     ?? '');
$email    = trim($body['email']    ?? '');
$password =      $body['password'] ?? '';

if (!$name || !$email || !$password) {
    jsonResponse(['success' => false, 'message' => 'All fields are required'], 400);
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    jsonResponse(['success' => false, 'message' => 'Invalid email address'], 400);
}
if (strlen($password) < 6) {
    jsonResponse(['success' => false, 'message' => 'Password must be at least 6 characters'], 400);
}

try {
    $db = getDB();

    // Check if email already exists
    $stmt = $db->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    if ($stmt->fetch()) {
        jsonResponse(['success' => false, 'message' => 'Email already registered'], 409);
    }

    // Hash password — Argon2ID (with bcrypt fallback if Argon2 unavailable)
    // PASSWORD_ALGO and PASSWORD_OPTIONS are defined in config.php
    $hashed = password_hash($password, PASSWORD_ALGO, PASSWORD_OPTIONS);
    if ($hashed === false) {
        jsonResponse(['success' => false, 'message' => 'Password hashing failed'], 500);
    }
    $stmt = $db->prepare('INSERT INTO users (name, email, password) VALUES (?, ?, ?)');
    $stmt->execute([$name, $email, $hashed]);

    jsonResponse(['success' => true, 'message' => 'Account created successfully']);
} catch (Exception $e) {
    jsonResponse(['success' => false, 'message' => 'Server error: ' . $e->getMessage()], 500);
}
