<?php
/**
 * Points d'entrée métier : comptes, RPC, images, paiement Stripe.
 */
declare(strict_types=1);

if (basename((string)($_SERVER['SCRIPT_FILENAME'] ?? '')) === basename(__FILE__)) {
    http_response_code(404);
    exit;
}

/* ------------------------------------------------------------------ */
/* Comptes                                                             */
/* ------------------------------------------------------------------ */

function auth_payload(array $user): array
{
    return [
        'user' => [
            'id' => $user['id'],
            'email' => $user['email'],
            'user_metadata' => ['full_name' => $user['full_name']],
        ],
        'profile' => [
            'id' => $user['id'],
            'email' => $user['email'],
            'full_name' => $user['full_name'],
            'avatar_url' => $user['avatar_url'],
            'role' => $user['role'],
            'created_at' => $user['created_at'],
        ],
    ];
}

function register_login_attempt(string $email, string $ip): void
{
    $stmt = db()->prepare('INSERT INTO login_attempts (email, ip, created_at) VALUES (?, ?, ?)');
    $stmt->execute([$email, $ip, now_iso()]);
}

function too_many_attempts(string $email, string $ip): bool
{
    $since = gmdate('Y-m-d\TH:i:s\Z', time() - 600);
    $stmt = db()->prepare(
        'SELECT COUNT(*) FROM login_attempts WHERE email = ? AND ip = ? AND created_at > ?'
    );
    $stmt->execute([$email, $ip, $since]);
    return (int)$stmt->fetchColumn() >= 10;
}

function handle_register(array $body): array
{
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $password = (string)($body['password'] ?? '');
    $fullName = trim((string)($body['full_name'] ?? ''));

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        throw new ApiError('Adresse email invalide', 400);
    }
    if (strlen($password) < 8) {
        throw new ApiError('Le mot de passe doit contenir au moins 8 caractères', 400);
    }

    $stmt = db()->prepare('SELECT id FROM profiles WHERE email = ?');
    $stmt->execute([$email]);
    if ($stmt->fetch()) {
        throw new ApiError('Un compte existe déjà avec cet email', 409);
    }

    $user = [
        'id' => uuid4(),
        'email' => $email,
        'full_name' => $fullName !== '' ? $fullName : null,
        'avatar_url' => null,
        'role' => 'user',
        'created_at' => now_iso(),
    ];
    $stmt = db()->prepare(
        'INSERT INTO profiles (id, email, password_hash, full_name, avatar_url, role, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([
        $user['id'],
        $email,
        password_hash($password, PASSWORD_DEFAULT),
        $user['full_name'],
        null,
        'user',
        $user['created_at'],
    ]);

    create_session($user['id']);
    return auth_payload($user);
}

function handle_login(array $body): array
{
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $password = (string)($body['password'] ?? '');
    $ip = client_ip();

    if ($email === '' || $password === '') {
        throw new ApiError('Email et mot de passe requis', 400);
    }
    if (too_many_attempts($email, $ip)) {
        throw new ApiError('Trop de tentatives. Réessaie dans 10 minutes.', 429);
    }

    $stmt = db()->prepare('SELECT * FROM profiles WHERE email = ?');
    $stmt->execute([$email]);
    $row = $stmt->fetch();

    if (!$row || !password_verify($password, (string)$row['password_hash'])) {
        register_login_attempt($email, $ip);
        throw new ApiError('Email ou mot de passe incorrect', 401);
    }

    if (password_needs_rehash((string)$row['password_hash'], PASSWORD_DEFAULT)) {
        $upd = db()->prepare('UPDATE profiles SET password_hash = ? WHERE id = ?');
        $upd->execute([password_hash($password, PASSWORD_DEFAULT), $row['id']]);
    }

    $del = db()->prepare('DELETE FROM login_attempts WHERE email = ? AND ip = ?');
    $del->execute([$email, $ip]);

    create_session((string)$row['id']);
    return auth_payload($row);
}

function handle_logout(): array
{
    $token = (string)($_COOKIE[SESSION_COOKIE] ?? '');
    if ($token !== '') {
        $stmt = db()->prepare('DELETE FROM sessions WHERE token_hash = ?');
        $stmt->execute([hash('sha256', $token)]);
    }
    clear_session_cookie();
    return ['ok' => true];
}

/* ------------------------------------------------------------------ */
/* RPC                                                                 */
/* ------------------------------------------------------------------ */

function rpc_my_download_links(array $body, ?array $user): array
{
    $u = require_user();
    $stmt = db()->prepare(
        'SELECT DISTINCT c.id AS course_id, c.title, c.slug, c.image_url,
                c.video_proof_url, c.download_url
         FROM courses c
         JOIN enrollments e ON e.course_id = c.id AND e.user_id = ?
         WHERE c.download_url IS NOT NULL AND c.download_url <> \'\'
           AND EXISTS (
             SELECT 1 FROM order_items oi
             JOIN orders o ON o.id = oi.order_id
             WHERE oi.course_id = c.id AND o.user_id = ? AND o.status = \'paid\'
           )
         ORDER BY c.title'
    );
    $stmt->execute([$u['id'], $u['id']]);
    return $stmt->fetchAll();
}

function rpc_all_download_links(array $body, ?array $user): array
{
    require_admin();
    $stmt = db()->query('SELECT id AS course_id, download_url FROM courses ORDER BY title');
    return $stmt->fetchAll();
}

function rpc_profile_emails(array $body, ?array $user): array
{
    require_admin();
    $ids = $body['p_user_ids'] ?? $body['ids'] ?? [];
    if (!is_array($ids) || !$ids) {
        return [];
    }
    $ids = array_slice(array_values(array_filter($ids, 'is_string')), 0, 200);
    if (!$ids) {
        return [];
    }
    $marks = implode(',', array_fill(0, count($ids), '?'));
    $stmt = db()->prepare("SELECT id AS user_id, email FROM profiles WHERE id IN ($marks)");
    $stmt->execute($ids);
    return $stmt->fetchAll();
}

/** Masque un contact : visible partiellement seulement. */
function mask_contact(?string $value): ?string
{
    if ($value === null || $value === '') {
        return $value;
    }
    if (strpos($value, '@') !== false) {
        [$name, $domain] = explode('@', $value, 2);
        $head = substr($name, 0, 2);
        return $head . str_repeat('*', max(1, strlen($name) - 2)) . '@' . $domain;
    }
    return substr($value, 0, 2) . str_repeat('*', max(1, strlen($value) - 2));
}

function rpc_order_status(array $body, ?array $user): array
{
    $sessionId = (string)($body['p_session_id'] ?? $body['session_id'] ?? '');
    if ($sessionId === '' || strpos($sessionId, 'cs_') !== 0) {
        throw new ApiError('Identifiant de session invalide', 400);
    }
    $stmt = db()->prepare(
        'SELECT status, delivery_method, delivery_contact, delivery_status
         FROM orders WHERE stripe_checkout_session_id = ? LIMIT 1'
    );
    $stmt->execute([$sessionId]);
    $row = $stmt->fetch();
    if (!$row) {
        return [];
    }
    $row['delivery_contact'] = mask_contact($row['delivery_contact'] ?? null);
    return [$row];
}

function handle_rpc(string $name, array $body, ?array $user): array
{
    switch ($name) {
        case 'get_my_download_links':
            return rpc_my_download_links($body, $user);
        case 'get_all_download_links':
            return rpc_all_download_links($body, $user);
        case 'get_profile_emails':
            return rpc_profile_emails($body, $user);
        case 'get_order_by_stripe_session':
            return rpc_order_status($body, $user);
        case 'set_user_role':
            $admin = require_admin();
            $target = (string)($body['p_user'] ?? $body['user_id'] ?? '');
            $role = (string)($body['p_role'] ?? $body['role'] ?? '');
            if (!in_array($role, ['user', 'admin'], true)) {
                throw new ApiError('Rôle invalide', 400);
            }
            if ($target === $admin['id'] && $role !== 'admin') {
                throw new ApiError('Tu ne peux pas retirer ton propre rôle admin', 400);
            }
            $stmt = db()->prepare('UPDATE profiles SET role = ? WHERE id = ?');
            $stmt->execute([$role, $target]);
            return ['ok' => true];
    }
    throw new ApiError('Fonction inconnue : ' . $name, 404);
}

/* ------------------------------------------------------------------ */
/* Images                                                              */
/* ------------------------------------------------------------------ */

function handle_upload(?array $user): array
{
    require_admin();
    if (!isset($_FILES['file']) || !is_array($_FILES['file'])) {
        throw new ApiError('Aucun fichier reçu', 400);
    }
    $file = $_FILES['file'];
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        throw new ApiError('Échec du transfert du fichier', 400);
    }
    if ((int)$file['size'] > 5 * 1024 * 1024) {
        throw new ApiError('Image trop lourde (5 Mo maximum)', 400);
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = (string)$finfo->file($file['tmp_name']);
    $allowed = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    if (!isset($allowed[$mime])) {
        throw new ApiError('Format non supporté. Utilise JPG, PNG ou WebP.', 400);
    }

    $dir = rtrim((string)cfg('uploads_dir'), '/\\') . '/courses';
    if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
        throw new ApiError('Dossier d’images non inscriptible', 500);
    }

    $name = gmdate('Ymd-His') . '-' . bin2hex(random_bytes(6)) . '.' . $allowed[$mime];
    $target = $dir . '/' . $name;
    if (!move_uploaded_file($file['tmp_name'], $target)) {
        throw new ApiError('Impossible d’enregistrer l’image', 500);
    }
    @chmod($target, 0644);

    return [
        'path' => 'courses/' . $name,
        'url' => rtrim((string)cfg('uploads_url'), '/') . '/courses/' . $name,
    ];
}

function handle_upload_delete(array $body): array
{
    require_admin();
    $path = (string)($body['path'] ?? '');
    if (!preg_match('#^courses/[A-Za-z0-9._-]+$#', $path)) {
        throw new ApiError('Chemin invalide', 400);
    }
    $full = rtrim((string)cfg('uploads_dir'), '/\\') . '/' . $path;
    if (is_file($full)) {
        @unlink($full);
    }
    return ['ok' => true];
}

/* ------------------------------------------------------------------ */
/* Paiement                                                            */
/* ------------------------------------------------------------------ */

function stripe_call(string $method, string $path, array $params): array
{
    $key = (string)cfg('stripe_secret');
    if ($key === '') {
        throw new ApiError('Paiement non configuré : clé Stripe absente de api/config.php', 503);
    }
    if (!function_exists('curl_init')) {
        throw new ApiError('L’extension PHP curl est nécessaire pour Stripe', 500);
    }

    $ch = curl_init('https://api.stripe.com/v1' . $path);
    $opts = [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPAUTH => CURLAUTH_BASIC,
        CURLOPT_USERPWD => $key . ':',
        CURLOPT_TIMEOUT => 25,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
    ];
    if ($method === 'POST') {
        $opts[CURLOPT_POST] = true;
        $opts[CURLOPT_POSTFIELDS] = http_build_query($params);
    }
    curl_setopt_array($ch, $opts);
    $raw = curl_exec($ch);
    $status = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $err = curl_error($ch);
    curl_close($ch);

    if ($raw === false) {
        throw new ApiError('Stripe injoignable : ' . $err, 502);
    }
    $data = json_decode((string)$raw, true);
    if (!is_array($data)) {
        throw new ApiError('Réponse Stripe illisible', 502);
    }
    if ($status >= 400) {
        $message = $data['error']['message'] ?? 'Erreur Stripe';
        throw new ApiError('Stripe : ' . $message, 502);
    }
    return $data;
}

function handle_checkout(array $body, ?array $user): array
{
    $items = $body['items'] ?? [];
    if (!is_array($items) || !$items) {
        throw new ApiError('Panier vide', 400);
    }

    $method = (string)($body['delivery_method'] ?? '');
    if (!in_array($method, ['telegram', 'email'], true)) {
        throw new ApiError('Mode de livraison invalide', 400);
    }
    $contact = trim((string)($body['delivery_contact'] ?? ''));
    if ($contact === '') {
        throw new ApiError('Contact de livraison requis', 400);
    }
    $contact = ltrim($contact, '@');
    if ($method === 'telegram' && !preg_match('/^[A-Za-z0-9_]{5,32}$/', $contact)) {
        throw new ApiError('Identifiant Telegram invalide', 400);
    }
    if ($method === 'email' && !filter_var($contact, FILTER_VALIDATE_EMAIL)) {
        throw new ApiError('Adresse email de livraison invalide', 400);
    }

    $guestEmail = null;
    if (!$user) {
        $guestEmail = strtolower(trim((string)($body['guest_email'] ?? '')));
        if (!filter_var($guestEmail, FILTER_VALIDATE_EMAIL)) {
            throw new ApiError('Adresse email requise pour commander sans compte', 400);
        }
    }

    $ids = [];
    foreach ($items as $item) {
        if (is_array($item) && isset($item['course_id']) && is_string($item['course_id'])) {
            $ids[] = $item['course_id'];
        }
    }
    $ids = array_values(array_unique($ids));
    if (!$ids) {
        throw new ApiError('Aucune formation valide dans le panier', 400);
    }

    $marks = implode(',', array_fill(0, count($ids), '?'));
    $stmt = db()->prepare(
        "SELECT id, title, price, status FROM courses WHERE id IN ($marks)"
    );
    $stmt->execute($ids);
    $courses = $stmt->fetchAll();

    if (count($courses) !== count($ids)) {
        throw new ApiError('Une formation du panier n’existe plus', 400);
    }

    $total = 0.0;
    foreach ($courses as $c) {
        if ($c['status'] !== 'published') {
            throw new ApiError('Formation indisponible : ' . $c['title'], 400);
        }
        $total += (float)$c['price'];
    }
    $total = round($total, 2);
    if ($total < (float)cfg('min_amount', 0.5)) {
        throw new ApiError('Montant trop faible pour un paiement', 400);
    }

    $orderId = uuid4();
    $paymentId = uuid4();
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare(
            'INSERT INTO orders (id, user_id, guest_email, total, status, delivery_method,
                                 delivery_contact, delivery_status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $orderId, $user['id'] ?? null, $guestEmail, $total, 'pending',
            $method, $contact, 'pending', now_iso(),
        ]);

        $itemStmt = $pdo->prepare(
            'INSERT INTO order_items (id, order_id, course_id, course_title, price, created_at)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        foreach ($courses as $c) {
            $itemStmt->execute([uuid4(), $orderId, $c['id'], $c['title'], (float)$c['price'], now_iso()]);
        }

        $payStmt = $pdo->prepare(
            'INSERT INTO payments (id, order_id, provider, amount, status, transaction_id, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        );
        $payStmt->execute([$paymentId, $orderId, 'stripe', $total, 'pending', null, now_iso()]);
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }

    $site = rtrim((string)cfg('site_url'), '/');
    $params = [
        'mode' => 'payment',
        'success_url' => $site . '/paiement/succes?session_id={CHECKOUT_SESSION_ID}',
        'cancel_url' => $site . '/panier',
        'client_reference_id' => $orderId,
        'metadata[order_id]' => $orderId,
        'payment_method_types[0]' => 'card',
    ];
    if ($user && !empty($user['email'])) {
        $params['customer_email'] = $user['email'];
    } elseif ($guestEmail) {
        $params['customer_email'] = $guestEmail;
    }

    $i = 0;
    foreach ($courses as $c) {
        $params["line_items[$i][quantity]"] = 1;
        $params["line_items[$i][price_data][currency]"] = 'eur';
        $params["line_items[$i][price_data][unit_amount]"] = (int)round((float)$c['price'] * 100);
        $params["line_items[$i][price_data][product_data][name]"] = (string)$c['title'];
        $i++;
    }

    try {
        $session = stripe_call('POST', '/checkout/sessions', $params);
    } catch (Throwable $e) {
        $upd = db()->prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?");
        $upd->execute([$orderId]);
        throw $e;
    }

    $sessionId = (string)($session['id'] ?? '');
    if ($sessionId === '' || empty($session['url'])) {
        throw new ApiError('Session de paiement invalide', 502);
    }

    $upd = db()->prepare('UPDATE orders SET stripe_checkout_session_id = ? WHERE id = ?');
    $upd->execute([$sessionId, $orderId]);

    return ['url' => $session['url'], 'order_id' => $orderId];
}

function stripe_verify_signature(string $payload, string $header, string $secret): bool
{
    if ($header === '' || $secret === '') {
        return false;
    }
    $timestamp = null;
    $signatures = [];
    foreach (explode(',', $header) as $part) {
        $pair = explode('=', trim($part), 2);
        if (count($pair) !== 2) {
            continue;
        }
        if ($pair[0] === 't') {
            $timestamp = (int)$pair[1];
        } elseif ($pair[0] === 'v1') {
            $signatures[] = $pair[1];
        }
    }
    if ($timestamp === null || !$signatures) {
        return false;
    }
    if (abs(time() - $timestamp) > 300) {
        return false;
    }
    $expected = hash_hmac('sha256', $timestamp . '.' . $payload, $secret);
    foreach ($signatures as $sig) {
        if (hash_equals($expected, $sig)) {
            return true;
        }
    }
    return false;
}

function handle_webhook(): array
{
    $payload = (string)file_get_contents('php://input');
    $secret = (string)cfg('stripe_webhook_secret');
    if ($secret === '') {
        throw new ApiError('Webhook non configuré', 503);
    }
    $signature = (string)($_SERVER['HTTP_STRIPE_SIGNATURE'] ?? '');
    if (!stripe_verify_signature($payload, $signature, $secret)) {
        throw new ApiError('Signature Stripe invalide', 400);
    }

    $event = json_decode($payload, true);
    if (!is_array($event) || empty($event['id']) || empty($event['type'])) {
        throw new ApiError('Événement illisible', 400);
    }

    $pdo = db();
    try {
        $ins = $pdo->prepare('INSERT INTO stripe_events (id, type, received_at) VALUES (?, ?, ?)');
        $ins->execute([$event['id'], $event['type'], now_iso()]);
    } catch (PDOException $e) {
        // Event déjà traité : on répond 200 pour couper les nouvelles tentatives.
        return ['received' => true, 'duplicate' => true];
    }

    $object = $event['data']['object'] ?? [];

    if ($event['type'] === 'checkout.session.completed') {
        $sessionId = (string)($object['id'] ?? '');
        $orderId = (string)($object['metadata']['order_id'] ?? $object['client_reference_id'] ?? '');
        $intent = $object['payment_intent'] ?? null;

        $stmt = $pdo->prepare('SELECT * FROM orders WHERE id = ? OR stripe_checkout_session_id = ?');
        $stmt->execute([$orderId, $sessionId]);
        $order = $stmt->fetch();
        if ($order) {
            $pdo->beginTransaction();
            try {
                if ($order['status'] !== 'paid') {
                    $upd = $pdo->prepare(
                        "UPDATE orders SET status = 'paid', stripe_payment_intent_id = ?,
                         stripe_checkout_session_id = COALESCE(stripe_checkout_session_id, ?)
                         WHERE id = ?"
                    );
                    $upd->execute([is_string($intent) ? $intent : null, $sessionId, $order['id']]);

                    $updPay = $pdo->prepare(
                        "UPDATE payments SET status = 'succeeded', transaction_id = ?
                         WHERE order_id = ? AND status <> 'succeeded'"
                    );
                    $updPay->execute([is_string($intent) ? $intent : $sessionId, $order['id']]);
                }

                $userId = $order['user_id'];
                if (!$userId && !empty($order['guest_email'])) {
                    $find = $pdo->prepare('SELECT id FROM profiles WHERE email = ?');
                    $find->execute([strtolower((string)$order['guest_email'])]);
                    $row = $find->fetch();
                    if ($row) {
                        $userId = $row['id'];
                    }
                }

                if ($userId) {
                    $items = $pdo->prepare('SELECT course_id FROM order_items WHERE order_id = ?');
                    $items->execute([$order['id']]);
                    $enroll = $pdo->prepare(
                        'INSERT OR IGNORE INTO enrollments (id, user_id, course_id, created_at) VALUES (?, ?, ?, ?)'
                    );
                    foreach ($items->fetchAll() as $item) {
                        if (!empty($item['course_id'])) {
                            $enroll->execute([uuid4(), $userId, $item['course_id'], now_iso()]);
                        }
                    }
                }
                $pdo->commit();
            } catch (Throwable $e) {
                $pdo->rollBack();
                throw $e;
            }
        }
    } elseif ($event['type'] === 'checkout.session.expired') {
        $sessionId = (string)($object['id'] ?? '');
        $upd = $pdo->prepare(
            "UPDATE orders SET status = 'cancelled' WHERE stripe_checkout_session_id = ? AND status = 'pending'"
        );
        $upd->execute([$sessionId]);
        $updPay = $pdo->prepare(
            "UPDATE payments SET status = 'failed'
             WHERE status = 'pending' AND order_id IN (SELECT id FROM orders WHERE stripe_checkout_session_id = ?)"
        );
        $updPay->execute([$sessionId]);
    } elseif ($event['type'] === 'charge.refunded') {
        $intent = (string)($object['payment_intent'] ?? '');
        if ($intent !== '') {
            $stmt = $pdo->prepare('SELECT id FROM orders WHERE stripe_payment_intent_id = ?');
            $stmt->execute([$intent]);
            $order = $stmt->fetch();
            if ($order) {
                $pdo->beginTransaction();
                try {
                    $upd = $pdo->prepare("UPDATE orders SET status = 'refunded' WHERE id = ?");
                    $upd->execute([$order['id']]);
                    $updPay = $pdo->prepare("UPDATE payments SET status = 'refunded' WHERE order_id = ?");
                    $updPay->execute([$order['id']]);
                    $del = $pdo->prepare(
                        'DELETE FROM enrollments WHERE course_id IN (SELECT course_id FROM order_items WHERE order_id = ?)'
                    );
                    $del->execute([$order['id']]);
                    $pdo->commit();
                } catch (Throwable $e) {
                    $pdo->rollBack();
                    throw $e;
                }
            }
        }
    }

    return ['received' => true];
}

function handle_payment_status(): array
{
    $sessionId = (string)($_GET['session_id'] ?? '');
    if ($sessionId === '') {
        throw new ApiError('session_id manquant', 400);
    }
    return ['data' => rpc_order_status(['p_session_id' => $sessionId], null)];
}

/* ------------------------------------------------------------------ */
/* Installation                                                        */
/* ------------------------------------------------------------------ */

function handle_setup(array $body): array
{
    if (!cfg('setup_install')) {
        throw new ApiError('Installation déjà fermée (setup_install = false)', 403);
    }
    $token = (string)($body['token'] ?? $_GET['token'] ?? '');
    if ($token === '' || !hash_equals((string)cfg('setup_token'), $token)) {
        throw new ApiError('Token invalide', 403);
    }

    $email = strtolower(trim((string)($body['email'] ?? '')));
    $password = (string)($body['password'] ?? '');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        throw new ApiError('Email admin invalide', 400);
    }
    if (strlen($password) < 10) {
        throw new ApiError('Mot de passe admin : 10 caractères minimum', 400);
    }

    $stmt = db()->prepare('SELECT COUNT(*) FROM profiles WHERE role = ?');
    $stmt->execute(['admin']);
    if ((int)$stmt->fetchColumn() > 0) {
        throw new ApiError('Un administrateur existe déjà', 409);
    }

    $hash = password_hash($password, PASSWORD_DEFAULT);
    $existing = db()->prepare('SELECT id FROM profiles WHERE email = ?');
    $existing->execute([$email]);
    $row = $existing->fetch();

    if ($row) {
        $upd = db()->prepare("UPDATE profiles SET role = 'admin', password_hash = ? WHERE id = ?");
        $upd->execute([$hash, $row['id']]);
    } else {
        $ins = db()->prepare(
            'INSERT INTO profiles (id, email, password_hash, full_name, avatar_url, role, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        );
        $ins->execute([uuid4(), $email, $hash, 'Administrateur', null, 'admin', now_iso()]);
    }

    return ['ok' => true, 'message' => 'Compte admin créé. Mets setup_install à false dans api/config.php.'];
}

function handle_set_role(array $body, ?array $user): array
{
    $admin = require_admin();
    $target = (string)($body['user_id'] ?? '');
    $role = (string)($body['role'] ?? '');
    if (!in_array($role, ['user', 'admin'], true)) {
        throw new ApiError('Rôle invalide', 400);
    }
    if ($target === $admin['id'] && $role !== 'admin') {
        throw new ApiError('Tu ne peux pas retirer ton propre rôle admin', 400);
    }
    $stmt = db()->prepare('UPDATE profiles SET role = ? WHERE id = ?');
    $stmt->execute([$role, $target]);
    return ['ok' => true];
}

function handle_health(): array
{
    $pdo = db();
    return [
        'ok' => true,
        'php' => PHP_VERSION,
        'sqlite' => $pdo->query('SELECT sqlite_version()')->fetchColumn(),
        'tables' => (int)$pdo->query("SELECT COUNT(*) FROM sqlite_master WHERE type = 'table'")->fetchColumn(),
    ];
}
