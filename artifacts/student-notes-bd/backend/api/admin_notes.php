<?php
/**
 * Admin Notes API
 *
 * GET  /api/admin_notes.php?status=pending  – list notes by status (admin only)
 * POST /api/admin_notes.php                 – approve or reject a note
 *   Body: { "note_id": 5, "action": "approve" | "reject" }
 *
 * Requires Authorization: Bearer <token>  AND  admin role.
 */
require_once __DIR__ . '/../config.php';

$user = getAuthUser();
if (!$user) {
    jsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
}
if ($user['role'] !== 'admin') {
    jsonResponse(['success' => false, 'message' => 'Admin access required'], 403);
}

$db     = getDB();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $status = $_GET['status'] ?? 'pending';
    $allowed = ['pending', 'approved', 'rejected'];
    if (!in_array($status, $allowed)) {
        jsonResponse(['success' => false, 'message' => 'Invalid status'], 400);
    }

    $stmt = $db->prepare(
        'SELECT n.*, u.name AS uploader_name
         FROM notes n
         JOIN users u ON u.id = n.uploader_id
         WHERE n.status = ?
         ORDER BY n.created_at DESC'
    );
    $stmt->execute([$status]);
    jsonResponse(['success' => true, 'notes' => $stmt->fetchAll()]);

} elseif ($method === 'POST') {
    $body   = json_decode(file_get_contents('php://input'), true);
    $noteId = (int)($body['note_id'] ?? 0);
    $action = $body['action'] ?? '';

    if (!$noteId || !in_array($action, ['approve', 'reject'])) {
        jsonResponse(['success' => false, 'message' => 'note_id and action (approve|reject) required'], 400);
    }

    $newStatus = $action === 'approve' ? 'approved' : 'rejected';
    $stmt = $db->prepare('UPDATE notes SET status = ? WHERE id = ?');
    $stmt->execute([$newStatus, $noteId]);

    jsonResponse(['success' => true, 'message' => 'Note status updated to ' . $newStatus]);
} else {
    jsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
}
