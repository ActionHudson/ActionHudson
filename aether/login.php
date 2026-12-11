<?php
header("Content-Type: application/json; charset=UTF-8");

require __DIR__ . '/ward.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    ward_fail(405, "Method not allowed");
}

ward_same_origin();

try {
    $pdo = ward_pdo();

    $input = json_decode(file_get_contents("php://input"), true);
    $username = is_string($input['username'] ?? null) ? $input['username'] : '';
    $password = is_string($input['password'] ?? null) ? $input['password'] : '';

    $stmt = $pdo->prepare("SELECT id, password, role FROM users WHERE username = ?");
    $stmt->execute([$username]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password'])) {
        http_response_code(401);
        echo json_encode(["status" => "error", "message" => "Invalid credentials"]);
        exit;
    }

    ward_start_session($pdo, (int) $user['id']);

    echo json_encode([
        "status" => "success",
        "role" => $user['role']
    ]);
} catch (Throwable $e) {
    ward_server_error($e);
}
