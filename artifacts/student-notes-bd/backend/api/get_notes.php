<?php
/**
 * GET /api/get_notes.php
 *
 * Query parameters:
 *   class      – filter by class (SSC | HSC | Admission)
 *   subject    – filter by subject
 *   search     – full-text search on title, subject and description
 *   page       – page number, 1-based (default: 1)
 *   page_size  – notes per page (default: 6, max: 50)
 *
 * Requires Authorization: Basic <credentials>  (checked in config.php)
 *
 * Response:
 *   { success: true, notes: [...], total: 42, page: 1, page_size: 6 }
 */
require_once __DIR__ . '/../config.php';   // also enforces Basic Auth

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
}

$class    = trim($_GET['class']     ?? '');
$subject  = trim($_GET['subject']   ?? '');
$search   = trim($_GET['search']    ?? '');
$page     = max(1, (int)($_GET['page']      ?? 1));
$pageSize = min(50, max(1, (int)($_GET['page_size'] ?? 6)));
$offset   = ($page - 1) * $pageSize;

try {
    $db = getDB();

    // ── Base WHERE clause ────────────────────────────────────────────────────
    $where  = 'n.status = "approved"';
    $params = [];

    if ($class) {
        $where   .= ' AND n.class = ?';
        $params[] = $class;
    }
    if ($subject) {
        $where   .= ' AND n.subject = ?';
        $params[] = $subject;
    }
    if ($search) {
        // Search title, subject AND description
        $where   .= ' AND (n.title LIKE ? OR n.subject LIKE ? OR n.description LIKE ?)';
        $like     = '%' . $search . '%';
        $params[] = $like;
        $params[] = $like;
        $params[] = $like;
    }

    // ── Total count (for hasMore / pagination UI) ────────────────────────────
    $countStmt = $db->prepare("SELECT COUNT(*) FROM notes n WHERE {$where}");
    $countStmt->execute($params);
    $total = (int)$countStmt->fetchColumn();

    // ── Paginated result ─────────────────────────────────────────────────────
    $sql = "SELECT n.*, u.name AS uploader_name
            FROM notes n
            JOIN users u ON u.id = n.uploader_id
            WHERE {$where}
            ORDER BY n.created_at DESC
            LIMIT ? OFFSET ?";

    $allParams   = array_merge($params, [$pageSize, $offset]);
    $stmt        = $db->prepare($sql);
    $stmt->execute($allParams);
    $notes = $stmt->fetchAll();

    jsonResponse([
        'success'   => true,
        'notes'     => $notes,
        'total'     => $total,
        'page'      => $page,
        'page_size' => $pageSize,
    ]);
} catch (Exception $e) {
    jsonResponse(['success' => false, 'message' => 'Server error: ' . $e->getMessage()], 500);
}
