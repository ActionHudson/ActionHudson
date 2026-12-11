<?php
header("Content-Type: application/json; charset=UTF-8");

require __DIR__ . '/ward.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    ward_fail(405, "Method not allowed");
}

ward_same_origin();

try {
    ward_end_session(ward_pdo());
    echo json_encode(["status" => "success", "message" => "Logged out"]);
} catch (Throwable $e) {
    ward_server_error($e);
}
