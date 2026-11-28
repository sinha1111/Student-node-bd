<?php
/**
 * Favorites API
 *
 * GET    /api/favorites.php         – list favorite notes for the logged-in user
 * POST   /api/favorites.php         – add a favorite   (body: { "note_id": 5 })
 * DELETE /api/favorites.php         – remove a favorite (body: { "note_id": 5 })
 *
 * All methods require Authorization: Bearer <token>
 */
require_once __DIR__ . '/../config.php';

$user = getAuthUser();
if (!$user) {
    jsonResponse(['success' => false, 'message' => 'Unauthorized'], 401);
}

$db     = getDB();
$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        $stmt = $db->prepare(
            'SELECT n.*, u.name AS uploader_name
             FROM favorites f
             JOIN notes n ON n.id = f.note_id
             JOIN users u ON u.id = n.uploader_id
             WHERE f.user_id = ? AND n.status = "approved"
             ORDER BY f.id DESC'
        );
        $stmt->execute([$user['id']]);
        jsonResponse(['success' => true, 'notes' => $stmt->fetchAll()]);

    case 'POST':
        $body    = json_decode(file_get_contents('php://input'), true);
        $noteId  = (int)($body['note_id'] ?? 0);
        if (!$noteId) jsonResponse(['success' => false, 'message' => 'note_id required'], 400);

        // Ignore duplicate (UNIQUE constraint handles it)
        $stmt = $db->prepare('INSERT IGNORE INTO favorites (user_id, note_id) VALUES (?, ?)');
        $stmt->execute([$user['id'], $noteId]);
        jsonResponse(['success' => true, 'message' => 'Added to favorites']);

    case 'DELETE':
        $body    = json_decode(file_get_contents('php://input'), true);
        $noteId  = (int)($body['note_id'] ?? 0);
        if (!$noteId) jsonResponse(['success' => false, 'message' => 'note_id required'], 400);

        $stmt = $db->prepare('DELETE FROM favorites WHERE user_id = ? AND note_id = ?');
        $stmt->execute([$user['id'], $noteId]);
        jsonResponse(['success' => true, 'message' => 'Removed from favorites']);

    default:
        jsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
}
