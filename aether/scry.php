<?php
header("Content-Type: application/json; charset=UTF-8");

require __DIR__ . '/ward.php';

$table = $_GET['table'] ?? '';
$id = $_GET['id'] ?? null;
ward_require_table($table);

try {
    $pdo = ward_pdo();

    if ($id === null || $id === '') {
        $stmt = $pdo->query("SELECT * FROM `$table`");
        echo json_encode($stmt->fetchAll());
        exit;
    }

    $stmt = $pdo->prepare("SELECT * FROM `$table` WHERE id = ?");
    $stmt->execute([$id]);
    $result = $stmt->fetch();

    if (!$result) {
        ward_fail(404, "Record not found");
    }

    echo json_encode($result);
} catch (Throwable $e) {
    ward_server_error($e);
}
