<?php
if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === basename(__FILE__)) {
    http_response_code(404);
    exit;
}

const WARD_ALLOWED_TABLES = ['plants', 'recipes', 'references', 'wow_characters'];
const WARD_SESSION_DAYS = 1;
const WARD_COOKIE = 'auth_token';

class WardException extends RuntimeException
{
}

function ward_config(): array
{
    static $config = null;
    if ($config === null) {
        $config = require(__DIR__ . '/../config.php');
    }
    return $config;
}

function ward_fail(int $code, string $message): void
{
    http_response_code($code);
    echo json_encode(["error" => $message]);
    exit;
}

// 'debug' => true in config.php shows the real error message.
function ward_server_error(Throwable $e): void
{
    $debug = !empty(ward_config()['debug']);
    $message = $e instanceof WardException || $debug
        ? $e->getMessage()
        : "Something went wrong on the server";
    ward_fail(500, $message);
}

function ward_pdo(): PDO
{
    $config = ward_config();
    $dsn = "mysql:host={$config['host']};dbname={$config['database']};charset=utf8mb4";

    return new PDO($dsn, $config['username'], $config['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
}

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

function ward_is_https(): bool
{
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || strtolower($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
}

function ward_set_cookie(string $value, int $expires): void
{
    setcookie(WARD_COOKIE, $value, [
        'expires' => $expires,
        'path' => '/',
        'secure' => ward_is_https(),
        'httponly' => true,
        'samesite' => 'Strict'
    ]);
}

function ward_token_hash(string $token): string
{
    return hash('sha256', $token);
}

function ward_start_session(PDO $pdo, int $userId): void
{
    $pdo->exec("DELETE FROM user_sessions WHERE expires_at < NOW()");

    $token = bin2hex(random_bytes(32));
    $expires = time() + WARD_SESSION_DAYS * 86400;

    $stmt = $pdo->prepare("INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES (?, ?, FROM_UNIXTIME(?))");
    $stmt->execute([$userId, ward_token_hash($token), $expires]);

    ward_set_cookie($token, $expires);
}

function ward_end_session(PDO $pdo): void
{
    $token = $_COOKIE[WARD_COOKIE] ?? '';
    if (is_string($token) && $token !== '') {
        $stmt = $pdo->prepare("DELETE FROM user_sessions WHERE token_hash = ?");
        $stmt->execute([ward_token_hash($token)]);
    }
    ward_set_cookie('', time() - 3600);
}

function ward_current_user(PDO $pdo): ?array
{
    $token = $_COOKIE[WARD_COOKIE] ?? '';
    if (!is_string($token) || $token === '') {
        return null;
    }

    $stmt = $pdo->prepare(
        "SELECT u.id, u.role FROM user_sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > NOW()"
    );
    $stmt->execute([ward_token_hash($token)]);

    return $stmt->fetch() ?: null;
}

function ward_require_user(PDO $pdo, ?string $requiredRole = null): array
{
    $user = ward_current_user($pdo);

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
        $stmt = $pdo->query("DESCRIBE `$table`");
        $cache[$table] = $stmt->fetchAll(PDO::FETCH_COLUMN);
    }

    return $cache[$table];
}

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
