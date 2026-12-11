<?php
// Add or update a recipe, with an optional new image, in one request.
// The image is only kept if the database save succeeds.
//
// Request: multipart/form-data
//   recipe  JSON object of recipe columns. Include "id" to update that recipe.
//           On update, "image_filename" (string or null) keeps or clears the
//           saved image when no new image is sent.
//   image   optional JPEG, PNG or WebP file, up to 5 MB
// Response: { "success": true, "id": ..., "image_filename": ... }
//
// Every check here matches src/Helpers/recipeValidation.js.
header("Content-Type: application/json; charset=UTF-8");

require __DIR__ . '/ward.php';

const RECIPE_TYPES = ['breakfast', 'lunch', 'dinner', 'dessert', 'other'];
const RECIPE_TEXT_MAX = 255;
const RECIPE_NUTRITION = [
    'kcal' => ['KCAL', true],
    'fat' => ['Fat', false],
    'saturates' => ['Saturated fat', false],
    'carbs' => ['Carbs', false],
    'sugars' => ['Sugars', false],
    'fibre' => ['Fibre', false],
    'protein' => ['Protein', false],
    'salt' => ['Salt', false],
];
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = [
    'image/jpeg' => 'jpg',
    'image/png' => 'png',
    'image/webp' => 'webp',
];

function recipe_text($value, string $label, bool $required): ?string
{
    if ($value === null || $value === '') {
        if ($required) {
            ward_fail(400, "$label is required");
        }
        return null;
    }
    if (!is_string($value)) {
        ward_fail(400, "$label must be text");
    }
    $value = trim($value);
    if ($value === '') {
        if ($required) {
            ward_fail(400, "$label is required");
        }
        return null;
    }
    $length = function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : strlen($value);
    if ($length > RECIPE_TEXT_MAX) {
        ward_fail(400, "$label must be " . RECIPE_TEXT_MAX . " characters or fewer");
    }
    return $value;
}

function recipe_number($value, string $label, $min, $max, bool $integer)
{
    if (!is_int($value) && !is_float($value)) {
        ward_fail(400, "$label must be a number");
    }
    if (is_float($value) && !is_finite($value)) {
        ward_fail(400, "$label must be a number");
    }
    if ($integer && floor($value) != $value) {
        ward_fail(400, "$label must be a whole number");
    }
    if ($value < $min || $value > $max) {
        ward_fail(400, "$label must be between $min and $max");
    }
    return $integer ? (int) $value : $value;
}

function recipe_list($value, string $label, bool $required): array
{
    if ($value === null && !$required) {
        return [];
    }
    if (!is_array($value) || ($value !== [] && array_keys($value) !== range(0, count($value) - 1))) {
        ward_fail(400, "$label must be a list");
    }
    if ($required && count($value) === 0) {
        ward_fail(400, "$label needs at least one entry");
    }
    return $value;
}

function recipe_string_list($value, string $label, bool $required): array
{
    $list = recipe_list($value, $label, $required);
    foreach ($list as $i => $entry) {
        if (!is_string($entry) || trim($entry) === '') {
            ward_fail(400, "$label entry " . ($i + 1) . " must be a piece of text");
        }
    }
    return $list;
}

function recipe_ingredients($value): array
{
    $list = recipe_list($value, 'Ingredients', true);
    $allowed = ['amount', 'unit', 'item', 'prep'];

    foreach ($list as $i => $ing) {
        $where = "Ingredient " . ($i + 1);
        if (!is_array($ing) || ($ing !== [] && array_keys($ing) === range(0, count($ing) - 1))) {
            ward_fail(400, "$where must be an object");
        }
        $unknown = array_diff(array_keys($ing), $allowed);
        if ($unknown) {
            ward_fail(400, "$where has unknown field \"" . reset($unknown) . "\"");
        }
        if (!isset($ing['item']) || !is_string($ing['item']) || trim($ing['item']) === '') {
            ward_fail(400, "$where needs an \"item\" name");
        }
        if (isset($ing['amount']) && ((!is_int($ing['amount']) && !is_float($ing['amount'])) || $ing['amount'] < 0)) {
            ward_fail(400, "$where \"amount\" must be a number, or null");
        }
        foreach (['unit', 'prep'] as $key) {
            if (isset($ing[$key]) && !is_string($ing[$key])) {
                ward_fail(400, "$where \"$key\" must be text");
            }
        }
    }
    return $list;
}

// Checks the recipe and returns only the columns this endpoint writes.
function recipe_clean(array $in): array
{
    $type = $in['recipe_type'] ?? null;
    if (!in_array($type, RECIPE_TYPES, true)) {
        ward_fail(400, "Pick a meal type");
    }

    $data = [
        'recipe_name' => recipe_text($in['recipe_name'] ?? null, 'Recipe name', true),
        'recipe_type' => $type,
        'source' => recipe_text($in['source'] ?? null, 'Source', false),
        'rating' => recipe_number($in['rating'] ?? null, 'Rating', 0, 5, true),
        'serves' => recipe_number($in['serves'] ?? null, 'Serves', 1, 12, true),
        'prep_time' => recipe_number($in['prep_time'] ?? null, 'Preparation time', 0, 600, true),
        'cook_time' => recipe_number($in['cook_time'] ?? null, 'Cooking time', 0, 600, true),
    ];
    foreach (RECIPE_NUTRITION as $key => [$label, $integer]) {
        $data[$key] = recipe_number($in[$key] ?? null, $label, 0, 9999, $integer);
    }
    $data['ingredients'] = json_encode(recipe_ingredients($in['ingredients'] ?? null));
    $data['method'] = json_encode(recipe_string_list($in['method'] ?? null, 'Method', true));
    $data['notes'] = json_encode(recipe_string_list($in['notes'] ?? null, 'Notes', false));

    return $data;
}

// An existing filename kept on update: a plain file name with an image extension.
function recipe_existing_filename($value): ?string
{
    if ($value === null || $value === '') {
        return null;
    }
    if (!is_string($value) || basename($value) !== $value || strpos($value, '..') !== false
        || !preg_match('/^[^\/\\\\:*?"<>|]{1,200}\.(jpe?g|png|webp|gif)$/i', $value)) {
        ward_fail(400, "Invalid image filename");
    }
    return $value;
}

// Checks an uploaded image and returns its file extension.
function recipe_check_image(array $file): string
{
    if (is_array($file['error'])) {
        ward_fail(400, "Send one image only");
    }
    switch ($file['error']) {
        case UPLOAD_ERR_OK:
            break;
        case UPLOAD_ERR_INI_SIZE:
        case UPLOAD_ERR_FORM_SIZE:
            ward_fail(413, "Image is too large for the server");
        default:
            ward_fail(400, "Image upload failed (code {$file['error']})");
    }
    if ($file['size'] <= 0 || $file['size'] > IMAGE_MAX_BYTES) {
        ward_fail(413, "Image must be 5 MB or smaller");
    }
    if (!is_uploaded_file($file['tmp_name'])) {
        ward_fail(400, "Invalid upload");
    }

    // Trust the file's contents, never the name or type the browser sent.
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
    if (!isset(IMAGE_TYPES[$mime])) {
        ward_fail(415, "Only JPEG, PNG or WebP images are allowed");
    }
    $info = @getimagesize($file['tmp_name']);
    if ($info === false || $info[0] < 1 || $info[1] < 1) {
        ward_fail(415, "File is not a valid image");
    }
    return IMAGE_TYPES[$mime];
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    ward_fail(405, "Method not allowed");
}

ward_same_origin();

// A body larger than post_max_size arrives with $_POST and $_FILES empty.
if (empty($_POST) && empty($_FILES) && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {
    ward_fail(413, "Request is too large for the server");
}

try {
    $pdo = ward_pdo();
} catch (PDOException $e) {
    ward_fail(500, "Server connection error");
}
ward_require_user($pdo);

$recipeIn = json_decode($_POST['recipe'] ?? '', true);
if (!is_array($recipeIn)) {
    ward_fail(400, "Invalid recipe data");
}

$id = $recipeIn['id'] ?? null;
$isUpdate = $id !== null && $id !== '';
if ($isUpdate && (!is_numeric($id) || (int) $id < 1)) {
    ward_fail(400, "Invalid recipe id");
}

// Check everything before touching the database or the image folder.
$data = recipe_clean($recipeIn);
$imageFile = isset($_FILES['image']) && $_FILES['image']['error'] !== UPLOAD_ERR_NO_FILE ? $_FILES['image'] : null;
$imageExt = $imageFile ? recipe_check_image($imageFile) : null;

$imageDir = __DIR__ . '/../data/recipeImages';
$imagePath = null;
$imageMoved = false;

try {
    if ($imageExt !== null) {
        $slug = strtolower(trim(preg_replace('/[^A-Za-z0-9]+/', '-', $data['recipe_name']), '-'));
        $slug = substr($slug, 0, 40) ?: 'recipe';
        $data['image_filename'] = $slug . '-' . bin2hex(random_bytes(4)) . '.' . $imageExt;
        $imagePath = "$imageDir/{$data['image_filename']}";
    } elseif ($isUpdate) {
        $data['image_filename'] = recipe_existing_filename($recipeIn['image_filename'] ?? null);
    }

    $pdo->beginTransaction();

    if ($isUpdate) {
        $check = $pdo->prepare("SELECT id FROM `recipes` WHERE id = ?");
        $check->execute([$id]);
        if (!$check->fetch()) {
            $pdo->rollBack();
            ward_fail(404, "Recipe $id not found");
        }

        $sets = implode(', ', array_map(fn($column) => "`$column` = ?", array_keys($data)));
        $stmt = $pdo->prepare("UPDATE `recipes` SET $sets WHERE id = ?");
        $stmt->execute([...array_values($data), $id]);
        $savedId = (int) $id;
    } else {
        $columns = implode('`, `', array_keys($data));
        $placeholders = implode(', ', array_fill(0, count($data), '?'));
        $stmt = $pdo->prepare("INSERT INTO `recipes` (`$columns`) VALUES ($placeholders)");
        $stmt->execute(array_values($data));
        $savedId = (int) $pdo->lastInsertId();
    }

    // Store the image last, while the database change can still be undone.
    if ($imagePath !== null) {
        if (!is_dir($imageDir) && !mkdir($imageDir, 0755, true)) {
            throw new RuntimeException("Image folder is missing and could not be created");
        }
        if (!move_uploaded_file($imageFile['tmp_name'], $imagePath)) {
            throw new RuntimeException("Could not save the image");
        }
        $imageMoved = true;
        @chmod($imagePath, 0644);
    }

    $pdo->commit();

    echo json_encode([
        "success" => true,
        "id" => $savedId,
        "image_filename" => $data['image_filename'] ?? null,
    ]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    if ($imageMoved && $imagePath !== null && is_file($imagePath)) {
        @unlink($imagePath);
    }
    http_response_code(500);
    echo json_encode(["error" => $e->getMessage()]);
}
