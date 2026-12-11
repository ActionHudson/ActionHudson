<?php
// Shared helpers for the write endpoints: DB connection, same-origin check,
// login check and column allow-listing. Included by other scripts only.

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === basename(__FILE__)) {
    http_response_code(404);
    exit;
}

const WARD_ALLOWED_TABLES = ['plants', 'recipes', 'references', 'wow_characters'];

function ward_fail(int $code, string $message): void
{
    http_response_code($code);
    echo json_encode(["error" => $message]);
    exit;
}

function ward_pdo(): PDO
{
    $config = require(__DIR__ . '/../config.php');
    $dsn = "mysql:host={$config['host']};dbname={$config['database']};charset=utf8mb4";

    return new PDO($dsn, $config['username'], $config['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
}

// The site and the API are served from the same host, so a browser request
// from anywhere else is refused. Requests without an Origin header are not
// browser cross-site requests and still have to pass the login check.
function ward_same_origin(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? null;
    if ($origin === null || $origin === '') {
        return;
    }

    $originHost = parse_url($origin, PHP_URL_HOST);
    $originPort = parse_url($origin, PHP_URL_PORT);
    $originHostPort = $originPort ? "$originHost:$originPort" : $originHost;
    $host = $_SERVER['HTTP_HOST'] ?? '';

    if (strcasecmp($originHostPort, $host) !== 0 && strcasecmp((string) $originHost, $host) !== 0) {
        ward_fail(403, "Cross-origin requests are not allowed");
    }
}

// Returns the logged-in user (id, role) or stops with 401/403.
function ward_require_user(PDO $pdo, ?string $requiredRole = null): array
{
    $token = $_COOKIE['auth_token'] ?? '';
    if (!is_string($token) || $token === '') {
        ward_fail(401, "You must be logged in");
    }

    $stmt = $pdo->prepare("SELECT id, role FROM users WHERE auth_token = ?");
    $stmt->execute([$token]);
    $user = $stmt->fetch();

    if (!$user) {
        ward_fail(401, "You must be logged in");
    }

    if ($requiredRole !== null && $user['role'] !== $requiredRole) {
        ward_fail(403, "You do not have permission to do this");
    }

    return $user;
}

function ward_require_table(string $table): void
{
    if (!in_array($table, WARD_ALLOWED_TABLES, true)) {
        ward_fail(400, "Invalid table");
    }
}

function ward_table_columns(PDO $pdo, string $table): array
{
    static $cache = [];
    if (!isset($cache[$table])) {
        // $table has already been checked against WARD_ALLOWED_TABLES.
        $stmt = $pdo->query("DESCRIBE `$table`");
        $cache[$table] = $stmt->fetchAll(PDO::FETCH_COLUMN);
    }

    return $cache[$table];
}

// Every key that will become a column name must be a real column of the table.
function ward_require_columns(PDO $pdo, string $table, array $keys): void
{
    $columns = ward_table_columns($pdo, $table);
    foreach ($keys as $key) {
        if (!is_string($key) || !in_array($key, $columns, true)) {
            ward_fail(400, "Unknown column: " . (is_string($key) ? $key : '(invalid)'));
        }
    }
}

function ward_db_value($val)
{
    if (is_array($val)) {
        return json_encode($val);
    }

    return $val === "" ? null : $val;
}
