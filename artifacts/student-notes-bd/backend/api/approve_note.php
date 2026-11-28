<?php
/**
 * ============================================================
 * API: approve_note.php
 * Method: POST
 * URL: /api/approve_note.php
 * ============================================================
 *
 * What it does:
 *   - Changes a note's status from "pending" → "approved"
 *   - Awards 10 points to the uploader (reward system)
 *   - Logs the point award in the point_history table
 *
 * Required headers:
 *   Authorization: Basic <base64(username:password)>
 *   X-Admin-Id: <admin user ID>
 *   Content-Type: application/json
 *
 * Request body (JSON):
 *   { "note_id": 5 }
 *
 * Success response:
 *   {
 *     "success": true,
 *     "message": "Note approved. 10 points awarded to uploader.",
 *     "data": {
 *       "note_id": 5,
 *       "uploader_id": 2,
 *       "uploader_name": "Rahim Ahmed",
 *       "points_awarded": 10,
 *       "uploader_total_points": 30
 *     }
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

    if ($noteId <= 0) {
        jsonResponse(['success' => false, 'message' => 'note_id is required in request body'], 400);
    }

    // ── 4. Fetch the note (must exist and be pending) ────────────────────────
    $stmt = $db->prepare(
        'SELECT n.id, n.status, n.uploader_id, u.name AS uploader_name, u.points AS current_points
         FROM notes n
         JOIN users u ON u.id = n.uploader_id
         WHERE n.id = ?
         LIMIT 1'
    );
    $stmt->execute([$noteId]);
    $note = $stmt->fetch();

    if (!$note) {
        jsonResponse(['success' => false, 'message' => 'Note not found'], 404);
    }

    if ($note['status'] === 'approved') {
        jsonResponse(['success' => false, 'message' => 'This note is already approved'], 409);
    }

    // ── 5. Use a transaction so everything succeeds or nothing does ───────────
    // If the DB crashes mid-way, we do not want points added without the note approved
    $db->beginTransaction();

    // 5a. Set note status to "approved"
    $stmt = $db->prepare('UPDATE notes SET status = "approved" WHERE id = ?');
    $stmt->execute([$noteId]);

    // 5b. Award 10 points to the uploader
    $pointsToAward = 10;
    $stmt = $db->prepare('UPDATE users SET points = points + ? WHERE id = ?');
    $stmt->execute([$pointsToAward, $note['uploader_id']]);

    // 5c. Record the award in point_history (audit trail)
    $stmt = $db->prepare(
        'INSERT INTO point_history (user_id, note_id, points, reason)
         VALUES (?, ?, ?, "Note approved")'
    );
    $stmt->execute([$note['uploader_id'], $noteId, $pointsToAward]);

    $db->commit();

    // Calculate total points after award
    $totalPoints = $note['current_points'] + $pointsToAward;

    jsonResponse([
        'success' => true,
        'message' => 'Note approved! ' . $pointsToAward . ' points awarded to ' . $note['uploader_name'],
        'data'    => [
            'note_id'               => $noteId,
            'uploader_id'           => $note['uploader_id'],
            'uploader_name'         => $note['uploader_name'],
            'points_awarded'        => $pointsToAward,
            'uploader_total_points' => $totalPoints,
        ],
    ]);

} catch (Exception $e) {
    // Roll back the transaction if something went wrong
    if (isset($db) && $db->inTransaction()) {
        $db->rollBack();
    }
    jsonResponse(['success' => false, 'message' => 'Database error: ' . $e->getMessage()], 500);
}
