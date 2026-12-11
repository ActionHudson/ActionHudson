<?php
header("Content-Type: application/json; charset=UTF-8");

require __DIR__ . '/ward.php';

try {
    $user = ward_current_user(ward_pdo());

    if (!$user) {
        http_response_code(401);
        echo json_encode(["authenticated" => false]);
        exit;
    }

    echo json_encode([
        "authenticated" => true,
        "role" => $user['role']
    ]);
} catch (Throwable $e) {
    ward_server_error($e);
}
