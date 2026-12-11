<?php
header("Content-Type: application/json; charset=UTF-8");

require __DIR__ . '/ward.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    ward_fail(405, "Method not allowed");
}

ward_same_origin();

$input = json_decode(file_get_contents("php://input"), true);

if (!$input || !isset($input['table']) || !isset($input['data']) || !is_array($input['data']) || empty($input['data'])) {
    ward_fail(400, "Invalid request format");
}

$table = $input['table'];
ward_require_table($table);

try {
    $pdo = ward_pdo();
    ward_require_user($pdo);

    $data = $input['data'];
    unset($data['id']);
    $columns = array_keys($data);
    ward_require_columns($pdo, $table, $columns);

    $columnString = implode("`, `", $columns);
    $placeholderString = implode(", ", array_fill(0, count($columns), "?"));

    $sql = "INSERT INTO `$table` (`$columnString`) VALUES ($placeholderString)";
    $stmt = $pdo->prepare($sql);
    $stmt->execute(array_map('ward_db_value', array_values($data)));

    echo json_encode(["success" => true, "id" => $pdo->lastInsertId()]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["error" => $e->getMessage()]);
}
