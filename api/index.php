<?php
/**
 * Point d'entrée unique de l'API FormaHub.
 * Toutes les routes passent par ici : /api/…
 */
declare(strict_types=1);

require __DIR__ . '/lib/bootstrap.php';
require __DIR__ . '/lib/schema.php';
require __DIR__ . '/lib/rules.php';
require __DIR__ . '/lib/query.php';
require __DIR__ . '/lib/handlers.php';

ini_set('display_errors', '0');
error_reporting(E_ALL);

/** Chemin demandé, sans le préfixe du dossier api/. */
function request_path(): string
{
    $uri = (string)parse_url((string)($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH);
    $script = str_replace('\\', '/', (string)($_SERVER['SCRIPT_NAME'] ?? '/api/index.php'));
    $base = rtrim(dirname($script), '/');
    if ($base !== '' && strpos($uri, $base) === 0) {
        $uri = substr($uri, strlen($base));
    }
    return '/' . trim($uri, '/');
}

$method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));
$path = request_path();

try {
    if ($method === 'OPTIONS') {
        http_response_code(204);
        exit;
    }

    if ($method !== 'GET' && $method !== 'HEAD') {
        assert_same_origin();
    }

    $user = current_user();

    // ---- Santé -----------------------------------------------------
    if ($path === '/health' || $path === '/') {
        json_out(handle_health());
    }

    // ---- Requêtes de données ---------------------------------------
    if ($path === '/q' && $method === 'POST') {
        $body = json_body();
        $result = query_run($body, $user);
        json_out([
            'data' => $result['data'],
            'count' => $result['count'],
            'error' => null,
        ]);
    }

    // ---- Comptes ---------------------------------------------------
    if ($path === '/auth/register' && $method === 'POST') {
        $body = json_body();
        $data = handle_register([
            'email' => $body['email'] ?? '',
            'password' => $body['password'] ?? '',
            'full_name' => $body['full_name'] ?? ($body['options']['data']['full_name'] ?? ''),
        ]);
        json_out($data);
    }

    if ($path === '/auth/login' && $method === 'POST') {
        json_out(handle_login(json_body()));
    }

    if ($path === '/auth/logout' && $method === 'POST') {
        json_out(handle_logout());
    }

    if ($path === '/auth/me' && $method === 'GET') {
        json_out($user ? auth_payload($user) : ['user' => null, 'profile' => null]);
    }

    // ---- RPC -------------------------------------------------------
    if ($method === 'POST' && strpos($path, '/rpc') === 0) {
        $body = json_body();
        $name = trim(substr($path, 4), '/');
        if ($name === '') {
            $name = (string)($body['name'] ?? '');
        }
        json_out(['data' => handle_rpc($name, $body, $user), 'error' => null]);
    }

    // ---- Images ----------------------------------------------------
    if ($path === '/upload' && $method === 'POST') {
        json_out(handle_upload($user));
    }

    if ($path === '/upload/delete' && $method === 'POST') {
        json_out(handle_upload_delete(json_body()));
    }

    // ---- Paiement --------------------------------------------------
    if ($path === '/checkout' && $method === 'POST') {
        json_out(handle_checkout(json_body(), $user));
    }

    if ($path === '/webhook' && $method === 'POST') {
        json_out(handle_webhook());
    }

    if ($path === '/payment-status' && $method === 'GET') {
        json_out(handle_payment_status());
    }

    // ---- Administration --------------------------------------------
    if ($path === '/admin/set-role' && $method === 'POST') {
        json_out(handle_set_role(json_body(), $user));
    }

    if ($path === '/setup' && ($method === 'POST' || $method === 'GET')) {
        $body = $method === 'POST' ? json_body() : $_GET;
        json_out(handle_setup($body));
    }

    throw new ApiError('Route inconnue : ' . $path, 404);
} catch (ApiError $e) {
    json_out(['data' => null, 'error' => $e->getMessage()], $e->status);
} catch (PDOException $e) {
    error_log('[forma] SQL: ' . $e->getMessage());
    json_out(['data' => null, 'error' => 'Erreur base de données'], 500);
} catch (Throwable $e) {
    error_log('[forma] ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    json_out(['data' => null, 'error' => 'Erreur serveur'], 500);
}
