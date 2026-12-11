<?php
header("Content-Type: application/json; charset=UTF-8");

require __DIR__ . '/ward.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    ward_fail(405, "Method not allowed");
}

ward_same_origin();

$rawInput = json_decode(file_get_contents("php://input"), true);

if (!$rawInput || !is_array($rawInput)) {
    ward_fail(400, "Invalid request format");
}

$isMulti = isset($rawInput[0]) && is_array($rawInput[0]);
$items = $isMulti ? $rawInput : [$rawInput];
$affectedRows = 0;

try {
    $pdo = ward_pdo();
    ward_require_user($pdo);

    // Check every item before changing anything.
    foreach ($items as $input) {
        if (!is_array($input) || !isset($input['table']) || !isset($input['id']) || $input['id'] === '') {
            ward_fail(400, "Missing table or id in payload");
        }
        ward_require_table($input['table']);
        $keys = array_diff(array_keys($input), ['table', 'id']);
        ward_require_columns($pdo, $input['table'], $keys);
    }

    $pdo->beginTransaction();

    foreach ($items as $input) {
        $table = $input['table'];
        $id = $input['id'];

        $setSegments = [];
        $values = [];

        foreach ($input as $column => $val) {
            if ($column === 'table' || $column === 'id') {
                continue;
            }

            $setSegments[] = "`$column` = ?";
            $values[] = ward_db_value($val);
        }

        if (!empty($setSegments)) {
            $values[] = $id;
            $setString = implode(", ", $setSegments);
            $sql = "UPDATE `$table` SET $setString WHERE `id` = ?";

            $stmt = $pdo->prepare($sql);
            $stmt->execute($values);
            $affectedRows += $stmt->rowCount();
        }
    }

    $pdo->commit();

    echo json_encode([
        "success" => true,
        "affected_rows" => $affectedRows
    ]);
} catch (Exception $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    echo json_encode(["error" => $e->getMessage()]);
}
