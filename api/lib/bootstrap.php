<?php
/**
 * Socle du serveur : configuration, base SQLite, sessions, réponses JSON.
 * Ce fichier n'est jamais appelé directement (api/lib/.htaccess le bloque).
 */
declare(strict_types=1);

if (basename((string)($_SERVER['SCRIPT_FILENAME'] ?? '')) === basename(__FILE__)) {
    http_response_code(404);
    exit;
}

$GLOBALS['FORMA_CFG'] = require dirname(__DIR__) . '/config.php';
$localCfg = dirname(__DIR__) . '/config.local.php';
if (is_file($localCfg)) {
    $GLOBALS['FORMA_CFG'] = array_merge($GLOBALS['FORMA_CFG'], require $localCfg);
}

function cfg(string $key, $default = null)
{
    return array_key_exists($key, $GLOBALS['FORMA_CFG']) ? $GLOBALS['FORMA_CFG'][$key] : $default;
}

/** Erreur métier renvoyée au client. */
class ApiError extends Exception
{
    public $status;
    public function __construct(string $message, int $status = 400)
    {
        parent::__construct($message);
        $this->status = $status;
    }
}

function now_iso(): string
{
    return gmdate('Y-m-d\TH:i:s\Z');
}

function uuid4(): string
{
    $b = random_bytes(16);
    $b[6] = chr((ord($b[6]) & 0x0f) | 0x40);
    $b[8] = chr((ord($b[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($b), 4));
}

function json_out($data, int $code = 200): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === '' || $raw === false) {
        return [];
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        throw new ApiError('Corps de requête JSON invalide', 400);
    }
    return $data;
}

function is_https(): bool
{
    if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
        return true;
    }
    return (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
}

function client_ip(): string
{
    return (string)($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    if (!extension_loaded('pdo_sqlite')) {
        json_out([
            'error' => "L'extension PHP pdo_sqlite est désactivée sur cet hébergement.",
            'hint' => "Active pdo_sqlite dans le panneau LWS (PHP > extensions), ou contacte le support LWS.",
        ], 500);
    }
    $path = (string)cfg('db_path');
    $dir = dirname($path);
    if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
        json_out(['error' => "Impossible de créer le dossier de la base : $dir"], 500);
    }
    $pdo = new PDO('sqlite:' . $path);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->exec('PRAGMA journal_mode=WAL');
    $pdo->exec('PRAGMA foreign_keys=ON');
    $pdo->exec('PRAGMA busy_timeout=5000');
    install_schema($pdo);
    return $pdo;
}

function install_schema(PDO $pdo): void
{
    $version = (int)$pdo->query('PRAGMA user_version')->fetchColumn();
    if ($version >= 1) {
        return;
    }
    $sql = file_get_contents(__DIR__ . '/../schema.sql');
    if ($sql === false) {
        throw new RuntimeException('schema.sql introuvable');
    }
    $pdo->beginTransaction();
    try {
        $pdo->exec($sql);
        $pdo->exec('PRAGMA user_version = 1');
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
}

/* ------------------------------------------------------------------ */
/* Sessions                                                            */
/* ------------------------------------------------------------------ */

const SESSION_COOKIE = 'forma_sid';

function set_session_cookie(string $token, int $days): void
{
    if (headers_sent()) {
        return;
    }
    setcookie(SESSION_COOKIE, $token, [
        'expires' => time() + $days * 86400,
        'path' => '/',
        'secure' => is_https(),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function clear_session_cookie(): void
{
    if (headers_sent()) {
        return;
    }
    setcookie(SESSION_COOKIE, '', [
        'expires' => time() - 3600,
        'path' => '/',
        'secure' => is_https(),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function create_session(string $userId): string
{
    $token = bin2hex(random_bytes(32));
    $days = (int)cfg('session_days', 30);
    $stmt = db()->prepare(
        'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
    );
    $stmt->execute([
        hash('sha256', $token),
        $userId,
        gmdate('Y-m-d\TH:i:s\Z', time() + $days * 86400),
        now_iso(),
    ]);
    set_session_cookie($token, $days);
    return $token;
}

function current_user(): ?array
{
    static $cached = false;
    static $user = null;
    if ($cached) {
        return $user;
    }
    $cached = true;
    $token = (string)($_COOKIE[SESSION_COOKIE] ?? '');
    if ($token === '') {
        return null;
    }
    $stmt = db()->prepare(
        'SELECT p.id, p.email, p.full_name, p.avatar_url, p.role, p.created_at
         FROM sessions s JOIN profiles p ON p.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > ?'
    );
    $stmt->execute([hash('sha256', $token), now_iso()]);
    $row = $stmt->fetch();
    $user = $row ?: null;
    return $user;
}

function require_user(): array
{
    $u = current_user();
    if (!$u) {
        throw new ApiError('Authentification requise', 401);
    }
    return $u;
}

function require_admin(): array
{
    $u = require_user();
    if (($u['role'] ?? '') !== 'admin') {
        throw new ApiError('Accès réservé à l’administrateur', 403);
    }
    return $u;
}

/** Refuse les requêtes d'écriture venues d'un autre site (SameSite + Origin). */
function assert_same_origin(): void
{
    $origin = (string)($_SERVER['HTTP_ORIGIN'] ?? '');
    if ($origin === '') {
        return;
    }
    $host = (string)($_SERVER['HTTP_HOST'] ?? '');
    $originHost = parse_url($origin, PHP_URL_HOST);
    $originPort = parse_url($origin, PHP_URL_PORT);
    $originNet = $originHost . ($originPort ? ':' . $originPort : '');
    $hostNoPort = preg_replace('/:\d+$/', '', $host);
    if ($originNet !== $host && $originNet !== $hostNoPort . (parse_url($origin, PHP_URL_PORT) ? ':443' : '')) {
        $schemeHost = (parse_url($origin, PHP_URL_SCHEME) ?: 'https') . '://' . $originNet;
        $site = rtrim((string)cfg('site_url'), '/');
        if (rtrim($schemeHost, '/') !== $site && $originNet !== $host) {
            throw new ApiError('Origine non autorisée', 403);
        }
    }
}

/* ------------------------------------------------------------------ */
/* Utilitaires SQL                                                     */
/* ------------------------------------------------------------------ */

function qi(string $identifier): string
{
    return '"' . str_replace('"', '""', $identifier) . '"';
}

/** Nettoie une valeur d'écriture selon le type de colonne. */
function cast_value(string $table, string $column, $value)
{
    $jsonCols = schema_json_cols($table);
    if (in_array($column, $jsonCols, true)) {
        if ($value === null) {
            return '[]';
        }
        if (is_array($value)) {
            return json_encode(array_values($value), JSON_UNESCAPED_UNICODE);
        }
        return '[]';
    }
    $boolCols = schema_bool_cols($table);
    if (in_array($column, $boolCols, true)) {
        if (is_string($value)) {
            return in_array(strtolower($value), ['1', 'true', 'yes', 'on'], true) ? 1 : 0;
        }
        return $value ? 1 : 0;
    }
    return $value;
}

/** Convertit une ligne renvoyée par SQLite en objet JSON attendu par le front. */
function decode_row(string $table, array $row): array
{
    foreach (schema_json_cols($table) as $col) {
        if (array_key_exists($col, $row)) {
            $decoded = json_decode((string)$row[$col], true);
            $row[$col] = is_array($decoded) ? $decoded : [];
        }
    }
    foreach (schema_bool_cols($table) as $col) {
        if (array_key_exists($col, $row)) {
            $row[$col] = (bool)$row[$col];
        }
    }
    return $row;
}
