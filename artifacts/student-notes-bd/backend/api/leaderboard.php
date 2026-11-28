<?php
/**
 * ============================================================
 * API: leaderboard.php
 * Method: GET
 * URL: /api/leaderboard.php
 * ============================================================
 *
 * What it does:
 *   - Returns the top 10 users sorted by their reward points
 *   - Also shows how many notes each user has had approved
 *
 * Required headers:
 *   Authorization: Basic <base64(username:password)>
 *
 * No request body needed.
 *
 * Success response:
 *   {
 *     "success": true,
 *     "message": "Leaderboard fetched",
 *     "data": {
 *       "leaderboard": [
 *         {
 *           "rank": 1,
 *           "user_id": 3,
 *           "name": "Rahim Ahmed",
 *           "points": 80,
 *           "approved_notes": 8,
 *           "member_since": "2026-01-15"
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

// ── 2. Fetch top 10 users by points ──────────────────────────────────────────
try {
    $db = getDB();

    // We JOIN with notes to count how many of each user's notes were approved.
    // LEFT JOIN means users with 0 approved notes are still included.
    $stmt = $db->prepare(
        'SELECT
            u.id                                       AS user_id,
            u.name,
            u.points,
            DATE(u.created_at)                         AS member_since,
            COUNT(n.id)                                AS approved_notes
         FROM users u
         LEFT JOIN notes n
               ON n.uploader_id = u.id
              AND n.status = "approved"
         WHERE u.role = "user"            -- exclude admin accounts from leaderboard
         GROUP BY u.id, u.name, u.points, u.created_at
         ORDER BY u.points DESC, approved_notes DESC
         LIMIT 10'
    );
    $stmt->execute();
    $rows = $stmt->fetchAll();

    // Add a rank number to each row (1, 2, 3, ...)
    $leaderboard = [];
    foreach ($rows as $index => $row) {
        $leaderboard[] = [
            'rank'           => $index + 1,
            'user_id'        => (int) $row['user_id'],
            'name'           => $row['name'],
            'points'         => (int) $row['points'],
            'approved_notes' => (int) $row['approved_notes'],
            'member_since'   => $row['member_since'],
        ];
    }

    jsonResponse([
        'success' => true,
        'message' => 'Leaderboard fetched successfully',
        'data'    => [
            'leaderboard' => $leaderboard,
        ],
    ]);

} catch (Exception $e) {
    jsonResponse(['success' => false, 'message' => 'Database error: ' . $e->getMessage()], 500);
}
