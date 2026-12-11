<?php
header("Content-Type: application/json; charset=UTF-8");

require __DIR__ . '/ward.php';

const MANIFEST_COLUMNS = [
    'recipes' => ['id', 'recipe_name', 'image_filename'],
];

$table = $_GET['table'] ?? '';
ward_require_table($table);

try {
    $columns = isset(MANIFEST_COLUMNS[$table])
        ? '`' . implode('`, `', MANIFEST_COLUMNS[$table]) . '`'
        : '*';

    $stmt = ward_pdo()->query("SELECT $columns FROM `$table`");
    echo json_encode($stmt->fetchAll());
} catch (Throwable $e) {
    ward_server_error($e);
}
