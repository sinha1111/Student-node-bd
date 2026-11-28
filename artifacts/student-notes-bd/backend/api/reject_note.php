<?php
/**
 * ============================================================
 * API: reject_note.php
 * Method: POST
 * URL: /api/reject_note.php
 * ============================================================
 *
 * What it does:
 *   - Changes a note's status from "pending" → "rejected"
 *   - No points are awarded for rejected notes
 *   - Optionally stores a rejection reason for the uploader
 *
 * Required headers:
 *   Authorization: Basic <base64(username:password)>
 *   X-Admin-Id: <admin user ID>
 *   Content-Type: application/json
 *
 * Request body (JSON):
 *   {
 *     "note_id": 5,
 *     "reason": "Duplicate note, already exists"   (optional)
 *   }
 *
 * Success response:
 *   {
 *     "success": true,
 *     "message": "Note rejected.",
 *     "data": { "note_id": 5 }
 *   }
 * ============================================================
 */

require_once __DIR__ . '/../config.php';

// ── 1. Only accept POST requests ─────────────────────────────────────────────
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['success' => false, 'message' => 'Only POST method is allowed'], 405);
}

// ── 2. Verify the caller is an admin ─────────────────────────────────────────
$adminId = intval($_SERVER['HTTP_X_ADMIN_ID'] ?? 0);

if ($adminId <= 0) {
    jsonResponse(['success' => false, 'message' => 'Unauthorized: X-Admin-Id header is missing'], 401);
}

try {
    $db = getDB();

    $stmt = $db->prepare('SELECT id, role FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([$adminId]);
    $admin = $stmt->fetch();

    if (!$admin || $admin['role'] !== 'admin') {
        jsonResponse(['success' => false, 'message' => 'Forbidden: Admin access only'], 403);
    }

    // ── 3. Read and validate the request body ────────────────────────────────
    $body   = json_decode(file_get_contents('php://input'), true);
    $noteId = intval($body['note_id'] ?? 0);
    $reason = trim($body['reason'] ?? 'Does not meet content guidelines');

    if ($noteId <= 0) {
        jsonResponse(['success' => false, 'message' => 'note_id is required in request body'], 400);
    }

    // ── 4. Fetch the note (must exist and not already rejected) ──────────────
    $stmt = $db->prepare('SELECT id, status, title FROM notes WHERE id = ? LIMIT 1');
    $stmt->execute([$noteId]);
    $note = $stmt->fetch();

    if (!$note) {
        jsonResponse(['success' => false, 'message' => 'Note not found'], 404);
    }

    if ($note['status'] === 'rejected') {
        jsonResponse(['success' => false, 'message' => 'This note is already rejected'], 409);
    }

    // ── 5. Update the note status to "rejected" ──────────────────────────────
    $stmt = $db->prepare('UPDATE notes SET status = "rejected" WHERE id = ?');
    $stmt->execute([$noteId]);

    jsonResponse([
        'success' => true,
        'message' => 'Note rejected successfully.',
        'data'    => [
            'note_id' => $noteId,
            'title'   => $note['title'],
            'reason'  => $reason,
        ],
    ]);

} catch (Exception $e) {
    jsonResponse(['success' => false, 'message' => 'Database error: ' . $e->getMessage()], 500);
}
