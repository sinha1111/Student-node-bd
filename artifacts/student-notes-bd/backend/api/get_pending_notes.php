<?php
/**
 * ============================================================
 * API: get_pending_notes.php
 * Method: GET
 * URL: /api/get_pending_notes.php
 * ============================================================
 *
 * What it does:
 *   - Returns all notes that are waiting for admin review
 *   - Includes the uploader's name alongside each note
 *
 * Required headers:
 *   Authorization: Basic <base64(username:password)>
 *   X-Admin-Id: <admin user ID>   (only admins can call this)
 *
 * Success response:
 *   {
 *     "success": true,
 *     "message": "Pending notes fetched",
 *     "data": {
 *       "count": 3,
 *       "notes": [
 *         {
 *           "id": 5,
 *           "title": "Physics Notes",
 *           "class": "SSC",
 *           "subject": "Physics",
 *           "description": "...",
 *           "file_url": "uploads/note_abc.pdf",
 *           "uploader_id": 2,
 *           "uploader_name": "Rahim Ahmed",
 *           "status": "pending",
 *           "created_at": "2026-04-13 10:30:00"
 *         },
 *         ...
 *       ]
 *     }
 *   }
 * ============================================================
 */

require_once __DIR__ . '/../config.php';

// ── 1. Only accept GET requests ──────────────────────────────────────────────
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonResponse(['success' => false, 'message' => 'Only GET method is allowed'], 405);
}

// ── 2. Verify the caller is an admin ─────────────────────────────────────────
$adminId = intval($_SERVER['HTTP_X_ADMIN_ID'] ?? 0);

if ($adminId <= 0) {
    jsonResponse(['success' => false, 'message' => 'Unauthorized: X-Admin-Id header is missing'], 401);
}

try {
    $db = getDB();

    // Check this user exists and has role = 'admin'
    $stmt = $db->prepare('SELECT id, role FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([$adminId]);
    $admin = $stmt->fetch();

    if (!$admin || $admin['role'] !== 'admin') {
        jsonResponse(['success' => false, 'message' => 'Forbidden: Admin access only'], 403);
    }

    // ── 3. Fetch all pending notes with uploader name ────────────────────────
    // We JOIN notes with users to get the uploader's name in one query
    $stmt = $db->prepare(
        'SELECT
            n.id,
            n.title,
            n.class,
            n.subject,
            n.description,
            n.file_url,
            n.uploader_id,
            u.name AS uploader_name,
            n.status,
            n.created_at
         FROM notes n
         JOIN users u ON u.id = n.uploader_id
         WHERE n.status = "pending"
         ORDER BY n.created_at ASC'   // oldest first (review in order submitted)
    );
    $stmt->execute();
    $notes = $stmt->fetchAll();

    jsonResponse([
        'success' => true,
        'message' => 'Pending notes fetched successfully',
        'data'    => [
            'count' => count($notes),
            'notes' => $notes,
        ],
    ]);

} catch (Exception $e) {
    jsonResponse(['success' => false, 'message' => 'Database error: ' . $e->getMessage()], 500);
}
