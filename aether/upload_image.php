<?php
// Upload a recipe image. Logged-in users only.
// Request: multipart/form-data with "image" (the file) and optional "name"
// (the recipe name, used to build a readable filename).
// Response: { "success": true, "filename": "..." }
header("Content-Type: application/json; charset=UTF-8");

require __DIR__ . '/ward.php';

const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
const UPLOAD_TYPES = [
    'image/jpeg' => 'jpg',
    'image/png' => 'png',
    'image/webp' => 'webp',
];

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    ward_fail(405, "Method not allowed");
}

ward_same_origin();

try {
    $pdo = ward_pdo();
    ward_require_user($pdo);
} catch (PDOException $e) {
    ward_fail(500, "Server connection error");
}

// A body larger than post_max_size arrives with $_FILES and $_POST empty.
if (empty($_FILES) && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {
    ward_fail(413, "File is too large for the server");
}

$file = $_FILES['image'] ?? null;
if (!$file || !is_array($file) || is_array($file['error'])) {
    ward_fail(400, "No image was sent");
}

switch ($file['error']) {
    case UPLOAD_ERR_OK:
        break;
    case UPLOAD_ERR_INI_SIZE:
    case UPLOAD_ERR_FORM_SIZE:
        ward_fail(413, "File is too large for the server");
    case UPLOAD_ERR_NO_FILE:
        ward_fail(400, "No image was sent");
    default:
        ward_fail(500, "Upload failed (code {$file['error']})");
}

if ($file['size'] <= 0 || $file['size'] > UPLOAD_MAX_BYTES) {
    ward_fail(413, "Image must be 5 MB or smaller");
}

if (!is_uploaded_file($file['tmp_name'])) {
    ward_fail(400, "Invalid upload");
}

// Trust the file's contents, never the name or type the browser sent.
$finfo = new finfo(FILEINFO_MIME_TYPE);
$mime = $finfo->file($file['tmp_name']);
if (!isset(UPLOAD_TYPES[$mime])) {
    ward_fail(415, "Only JPEG, PNG or WebP images are allowed");
}

$info = @getimagesize($file['tmp_name']);
if ($info === false || $info[0] < 1 || $info[1] < 1) {
    ward_fail(415, "File is not a valid image");
}

$name = (string) ($_POST['name'] ?? 'recipe');
$slug = strtolower(trim(preg_replace('/[^A-Za-z0-9]+/', '-', $name), '-'));
$slug = substr($slug, 0, 40);
if ($slug === '') {
    $slug = 'recipe';
}
$filename = $slug . '-' . bin2hex(random_bytes(4)) . '.' . UPLOAD_TYPES[$mime];

$dir = __DIR__ . '/../data/recipeImages';
if (!is_dir($dir) && !mkdir($dir, 0755, true)) {
    ward_fail(500, "Image folder is missing and could not be created");
}

if (!move_uploaded_file($file['tmp_name'], "$dir/$filename")) {
    ward_fail(500, "Could not save the image");
}
@chmod("$dir/$filename", 0644);

echo json_encode(["success" => true, "filename" => $filename]);
