<?php
header("Content-Type: application/json; charset=UTF-8");

require __DIR__ . '/ward.php';

$method = $_SERVER['REQUEST_METHOD'];
if ($method !== 'GET' && $method !== 'POST') {
    ward_fail(405, "Method not allowed");
}

try {
    $pdo = ward_pdo();

    $input = $method === 'POST' ? json_decode(file_get_contents("php://input"), true) : null;
    $table = $_GET['table'] ?? ($input['table'] ?? '');
    ward_require_table($table);

    if ($method === 'GET') {
        $id = $_GET['id'] ?? null;

        if ($id) {
            $stmt = $pdo->prepare("SELECT * FROM `$table` WHERE id = ?");
            $stmt->execute([$id]);
            $data = $stmt->fetch();
            echo json_encode($data ?: ["error" => "Record not found"]);
        } else {
            $columns = ward_table_columns($pdo, $table);
            echo json_encode(array_fill_keys($columns, ''));
        }
        exit;
    }

    // POST: insert or update, admin only (matches the /aethereditor route).
    ward_same_origin();
    ward_require_user($pdo, 'admin');

    if (!isset($input['data']) || !is_array($input['data']) || empty($input['data'])) {
        ward_fail(400, "Invalid request format");
    }

    $data = $input['data'];
    $id = $data['id'] ?? null;
    unset($data['id']);
    ward_require_columns($pdo, $table, array_keys($data));

    if ($id !== null && $id !== '') {
        $setSegments = [];
        $values = [];
        foreach ($data as $column => $val) {
            $setSegments[] = "`$column` = ?";
            $values[] = ward_db_value($val);
        }
        $values[] = $id;
        $sql = "UPDATE `$table` SET " . implode(", ", $setSegments) . " WHERE `id` = ?";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($values);
        echo json_encode(["success" => true, "affected_rows" => $stmt->rowCount()]);
    } else {
        $columns = array_keys($data);
        $colString = implode("`, `", $columns);
        $placeholders = implode(", ", array_fill(0, count($columns), "?"));
        $values = array_map('ward_db_value', array_values($data));

        $sql = "INSERT INTO `$table` (`$colString`) VALUES ($placeholders)";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($values);
        echo json_encode(["success" => true, "id" => $pdo->lastInsertId()]);
    }
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["error" => $e->getMessage()]);
}
