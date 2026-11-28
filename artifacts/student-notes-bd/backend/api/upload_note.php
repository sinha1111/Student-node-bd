<?php
/**
 * ============================================================
 * API: upload_note.php
 * Method: POST
 * URL: /api/upload_note.php
 * ============================================================
 *
 * What it does:
 *   - Accepts a PDF file + note details from the mobile app
 *   - Saves the PDF inside the uploads/ folder with a unique name
 *   - Inserts a new row in the notes table with status = "pending"
 *   - Admin must approve before the note is visible to everyone
 *
 * Required headers:
 *   Authorization: Basic <base64(username:password)>
 *   X-User-Id: <uploader's user ID>   (sent by the app after login)
 *
 * Required form fields (multipart/form-data):
 *   title        (text)
 *   class        (text: SSC | HSC | Admission)
 *   subject      (text)
 *   description  (text)
 *   file         (PDF file, max 20 MB)
 *
 * Success response:
 *   { "success": true, "message": "...", "data": { "note_id": 5 } }
 *
 * Error response:
 *   { "success": false, "message": "..." }
 * ============================================================
 */

// Load config.php — this sets up DB, Basic Auth check, and helper functions
require_once __DIR__ . '/../config.php';

// ── 1. Only accept POST requests ────────────────────────────────────────────
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['success' => false, 'message' => 'Only POST method is allowed'], 405);
}

// ── 2. Get the uploader ID from request header ───────────────────────────────
// The app sends X-User-Id after the user logs in
$uploaderId = intval($_SERVER['HTTP_X_USER_ID'] ?? 0);

if ($uploaderId <= 0) {
    jsonResponse(['success' => false, 'message' => 'Unauthorized: X-User-Id header is missing or invalid'], 401);
}

// Verify the uploader exists in the database
try {
    $db   = getDB();
    $stmt = $db->prepare('SELECT id, name FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([$uploaderId]);
    $uploader = $stmt->fetch();

    if (!$uploader) {
        jsonResponse(['success' => false, 'message' => 'User not found'], 404);
    }
} catch (Exception $e) {
    jsonResponse(['success' => false, 'message' => 'Database error: ' . $e->getMessage()], 500);
}

// ── 3. Validate text fields ──────────────────────────────────────────────────
$title       = trim($_POST['title']       ?? '');
$class       = trim($_POST['class']       ?? '');
$subject     = trim($_POST['subject']     ?? '');
$description = trim($_POST['description'] ?? '');

// Check nothing is empty
if (empty($title)) {
    jsonResponse(['success' => false, 'message' => 'Title is required'], 400);
}
if (empty($class)) {
    jsonResponse(['success' => false, 'message' => 'Class is required'], 400);
}
if (empty($subject)) {
    jsonResponse(['success' => false, 'message' => 'Subject is required'], 400);
}
if (empty($description)) {
    jsonResponse(['success' => false, 'message' => 'Description is required'], 400);
}

// class must be one of the allowed values
$allowedClasses = ['SSC', 'HSC', 'Admission'];
if (!in_array($class, $allowedClasses, true)) {
    jsonResponse(['success' => false, 'message' => 'Invalid class. Must be SSC, HSC, or Admission'], 400);
}

// ── 4. Validate the uploaded file ────────────────────────────────────────────
// Check that a file was actually sent
if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
    jsonResponse(['success' => false, 'message' => 'PDF file is required'], 400);
}

$file = $_FILES['file'];

// Check file type — must be a PDF
$mimeType = mime_content_type($file['tmp_name']);
if ($mimeType !== 'application/pdf') {
    jsonResponse(['success' => false, 'message' => 'Only PDF files are allowed'], 415);
}

// Check file size — must be under 20 MB
$maxSize = 20 * 1024 * 1024; // 20 MB in bytes
if ($file['size'] > $maxSize) {
    jsonResponse(['success' => false, 'message' => 'File is too large. Maximum allowed is 20 MB'], 413);
}

// ── 5. Save the PDF to the uploads/ folder ──────────────────────────────────
// Make sure the uploads/ folder exists (create it if not)
if (!is_dir(UPLOAD_DIR)) {
    mkdir(UPLOAD_DIR, 0755, true);
}

// Generate a unique filename so files never overwrite each other
// Example: note_abc123def456.pdf
$uniqueName = 'note_' . bin2hex(random_bytes(8)) . '.pdf';
$savePath   = UPLOAD_DIR . $uniqueName;

// Move the uploaded file from the temp location to uploads/
if (!move_uploaded_file($file['tmp_name'], $savePath)) {
    jsonResponse(['success' => false, 'message' => 'Failed to save the file. Check server permissions'], 500);
}

// Build the public URL the app can use to open/download the file
$fileUrl = UPLOAD_URL . $uniqueName;

// ── 6. Insert the note into the database ────────────────────────────────────
try {
    $stmt = $db->prepare(
        'INSERT INTO notes (title, class, subject, description, file_url, uploader_id, status)
         VALUES (?, ?, ?, ?, ?, ?, "pending")'
    );
    $stmt->execute([$title, $class, $subject, $description, $fileUrl, $uploaderId]);

    $noteId = $db->lastInsertId();

    jsonResponse([
        'success' => true,
        'message' => 'Note submitted successfully! An admin will review it shortly.',
        'data'    => [
            'note_id'       => $noteId,
            'file_url'      => $fileUrl,
            'uploader_name' => $uploader['name'],
            'status'        => 'pending',
        ],
    ]);

} catch (Exception $e) {
    // If DB insert failed, remove the uploaded file to avoid orphan files
    if (file_exists($savePath)) {
        unlink($savePath);
    }
    jsonResponse(['success' => false, 'message' => 'Database error: ' . $e->getMessage()], 500);
}
