<?php
/**
 * Database + security configuration for Student Notes BD
 */

define('DB_HOST',    'localhost');
define('DB_NAME',    'student_notes_bd');
define('DB_USER',    'root');          // Change to your DB username
define('DB_PASS',    '');              // Change to your DB password
define('DB_CHARSET', 'utf8mb4');

// JWT/token secret – use a long random string in production
define('JWT_SECRET', 'change_this_to_a_random_secret_key');

// ── Password hashing (Argon2ID — OWASP recommended) ──────────────────────────
// Requires PHP 7.3+ and --with-password-argon2 compile flag (most hosts support this)
// Fallback: PASSWORD_BCRYPT with cost 12 (used if Argon2 is unavailable)
define('PASSWORD_ALGO', defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT);
define('PASSWORD_OPTIONS', defined('PASSWORD_ARGON2ID')
    ? [
        'memory_cost' => 65536,  // 64 MB — OWASP minimum recommendation
        'time_cost'   => 4,      // 4 iterations
        'threads'     => 1,      // 1 thread (portable across servers)
    ]
    : ['cost' => 12]             // bcrypt fallback: cost 12 ≈ 0.3s on modern hardware
);

// ── Basic Auth credentials ───────────────────────────────────────────────────
// These MUST match the values hardcoded in the mobile app (NotesContext.tsx)
define('API_BASIC_USER', 'student_notes_bd');
define('API_BASIC_PASS', 'snbd_secret_2026');

// Upload directory (relative to API root, must be writable by the web server)
define('UPLOAD_DIR', __DIR__ . '/uploads/');
define('UPLOAD_URL', 'https://your-domain.com/api/uploads/'); // Public URL prefix

// ── CORS ─────────────────────────────────────────────────────────────────────
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Basic-Auth');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// ── Enforce Basic Auth on every request ─────────────────────────────────────
requireBasicAuth();

// ────────────────────────────────────────────────────────────────────────────

/**
 * Validates the Authorization: Basic <credentials> header.
 * Returns void on success; sends 401 and exits on failure.
 */
function requireBasicAuth(): void {
    $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? '';

    // Some servers (Apache with CGI) expose it differently
    if (!$authHeader && isset($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
        $authHeader = $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
    }
    if (!$authHeader && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        $authHeader = $headers['Authorization'] ?? '';
    }

    if (!preg_match('/^Basic\s+(.+)$/i', $authHeader, $m)) {
        jsonResponse(['success' => false, 'message' => 'Unauthorized: Basic Auth required'], 401);
    }

    $decoded = base64_decode($m[1], true);
    if ($decoded === false) {
        jsonResponse(['success' => false, 'message' => 'Unauthorized: malformed credentials'], 401);
    }

    [$user, $pass] = array_pad(explode(':', $decoded, 2), 2, '');

    // Constant-time comparison to prevent timing attacks
    $userOk = hash_equals(API_BASIC_USER, $user);
    $passOk = hash_equals(API_BASIC_PASS, $pass);

    if (!$userOk || !$passOk) {
        jsonResponse(['success' => false, 'message' => 'Unauthorized: invalid credentials'], 401);
    }
}

/**
 * Open a PDO connection to the database.
 */
function getDB(): PDO {
    $dsn = sprintf('mysql:host=%s;dbname=%s;charset=%s', DB_HOST, DB_NAME, DB_CHARSET);
    return new PDO($dsn, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
}

/**
 * Send a JSON response and exit.
 */
function jsonResponse(array $data, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

/**
 * Authenticate user from Bearer token (simple signed payload).
 * Returns user row array on success, or null.
 */
function getAuthUser(): ?array {
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';

    // If Basic Auth consumed the header, try X-Bearer fallback
    if (stripos($header, 'Basic ') === 0) {
        $header = $_SERVER['HTTP_X_BEARER'] ?? '';
    }

    if (!preg_match('/Bearer\s+(.+)/i', $header, $m)) return null;
    $token = $m[1];

    $payload = json_decode(base64_decode($token), true);
    if (!$payload || empty($payload['user_id'])) return null;

    $sig = hash_hmac('sha256', $payload['user_id'] . $payload['email'], JWT_SECRET);
    if (!hash_equals($sig, $payload['sig'] ?? '')) return null;

    try {
        $stmt = getDB()->prepare('SELECT * FROM users WHERE id = ? LIMIT 1');
        $stmt->execute([$payload['user_id']]);
        return $stmt->fetch() ?: null;
    } catch (Exception $e) {
        return null;
    }
}

/**
 * Create a signed token for a user.
 */
function createToken(array $user): string {
    $sig = hash_hmac('sha256', $user['id'] . $user['email'], JWT_SECRET);
    return base64_encode(json_encode(['user_id' => $user['id'], 'email' => $user['email'], 'sig' => $sig]));
}
