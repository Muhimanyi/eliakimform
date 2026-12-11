<?php
/**
 * Règles d'accès, côté serveur uniquement.
 * Remplace les politiques RLS de Postgres : le client ne parle jamais à la base.
 */
declare(strict_types=1);

if (basename((string)($_SERVER['SCRIPT_FILENAME'] ?? '')) === basename(__FILE__)) {
    http_response_code(404);
    exit;
}

function is_admin(?array $user): bool
{
    return $user !== null && ($user['role'] ?? '') === 'admin';
}

/** Filtre SQL (fragment + paramètres). */
function cond(string $sql, array $params = []): array
{
    return ['sql' => $sql, 'params' => $params];
}

/**
 * Lecture : quelles lignes l'appelant peut-il voir ?
 * @return array{ok:bool, where:array}
 */
function read_scope(string $table, ?array $user): array
{
    $admin = is_admin($user);
    switch ($table) {
        case 'categories':
        case 'instructors':
        case 'faqs':
            return ['ok' => true, 'where' => []];

        case 'courses':
            return ['ok' => true, 'where' => $admin ? [] : [cond("status = 'published'")]];

        case 'modules':
            return [
                'ok' => true,
                'where' => $admin ? [] : [cond(
                    "course_id IN (SELECT id FROM courses WHERE status = 'published')"
                )],
            ];

        case 'lessons':
            return [
                'ok' => true,
                'where' => $admin ? [] : [cond(
                    "module_id IN (
                        SELECT m.id FROM modules m JOIN courses c ON c.id = m.course_id
                        WHERE c.status = 'published'
                    )"
                )],
            ];

        case 'blog_posts':
            return ['ok' => true, 'where' => $admin ? [] : [cond("status = 'published'")]];

        case 'reviews':
            return ['ok' => true, 'where' => []];

        case 'profiles':
            // Les lignes sont publiques, mais les colonnes sensibles sont masquées
            // par mask_row() : email et empreinte de mot de passe.
            return ['ok' => true, 'where' => []];

        case 'orders':
            if ($admin) {
                return ['ok' => true, 'where' => []];
            }
            if (!$user) {
                return ['ok' => false, 'where' => []];
            }
            return ['ok' => true, 'where' => [cond('user_id = ?', [$user['id']])]];

        case 'order_items':
        case 'payments':
            if ($admin) {
                return ['ok' => true, 'where' => []];
            }
            if (!$user) {
                return ['ok' => false, 'where' => []];
            }
            return [
                'ok' => true,
                'where' => [cond(
                    'order_id IN (SELECT id FROM orders WHERE user_id = ?)',
                    [$user['id']]
                )],
            ];

        case 'enrollments':
            if ($admin) {
                return ['ok' => true, 'where' => []];
            }
            if (!$user) {
                return ['ok' => false, 'where' => []];
            }
            return ['ok' => true, 'where' => [cond('user_id = ?', [$user['id']])]];

        default:
            return ['ok' => false, 'where' => []];
    }
}

/**
 * Écriture : qui peut insérer / modifier / supprimer quoi ?
 * @return array{ok:bool, where:array, columns:?array}
 */
function write_scope(string $table, string $op, ?array $user): array
{
    $admin = is_admin($user);
    $adminTables = ['categories', 'instructors', 'courses', 'modules', 'lessons', 'faqs', 'blog_posts'];

    if (in_array($table, $adminTables, true)) {
        return ['ok' => $admin, 'where' => [], 'columns' => null];
    }

    switch ($table) {
        case 'reviews':
            if (!$user) {
                return ['ok' => false, 'where' => [], 'columns' => null];
            }
            if ($admin) {
                return ['ok' => true, 'where' => [], 'columns' => null];
            }
            $own = [cond('user_id = ?', [$user['id']])];
            if ($op === 'insert') {
                return ['ok' => true, 'where' => [], 'columns' => null];
            }
            return ['ok' => true, 'where' => $own, 'columns' => null];

        case 'profiles':
            if (!$user) {
                return ['ok' => false, 'where' => [], 'columns' => null];
            }
            if ($admin) {
                // Le rôle ne change que par /api/admin/set-role.
                return ['ok' => true, 'where' => [], 'columns' => ['full_name', 'avatar_url', 'email']];
            }
            if ($op !== 'update') {
                return ['ok' => false, 'where' => [], 'columns' => null];
            }
            return [
                'ok' => true,
                'where' => [cond('id = ?', [$user['id']])],
                'columns' => ['full_name', 'avatar_url'],
            ];

        case 'orders':
            // Insertion, suppression et statut de paiement : serveur / webhook seulement.
            if (!$admin || $op !== 'update') {
                return ['ok' => false, 'where' => [], 'columns' => null];
            }
            return [
                'ok' => true,
                'where' => [],
                'columns' => ['delivery_status', 'delivery_method', 'delivery_contact'],
            ];

        default:
            // payments, order_items, enrollments, sessions...
            return ['ok' => false, 'where' => [], 'columns' => null];
    }
}

/** Formations dont l'utilisateur a l'accès (inscription payée). */
function enrolled_course_ids(?array $user): array
{
    static $cache = [];
    $key = $user ? $user['id'] : 'anon';
    if (isset($cache[$key])) {
        return $cache[$key];
    }
    if (!$user) {
        return $cache[$key] = [];
    }
    $stmt = db()->prepare(
        'SELECT DISTINCT e.course_id
         FROM enrollments e
         JOIN courses c ON c.id = e.course_id
         WHERE e.user_id = ?'
    );
    $stmt->execute([$user['id']]);
    $cache[$key] = array_map(static function ($r) {
        return $r['course_id'];
    }, $stmt->fetchAll());
    return $cache[$key];
}

function lesson_course_id(string $moduleId): ?string
{
    static $cache = [];
    if (array_key_exists($moduleId, $cache)) {
        return $cache[$moduleId];
    }
    $stmt = db()->prepare('SELECT course_id FROM modules WHERE id = ?');
    $stmt->execute([$moduleId]);
    $row = $stmt->fetch();
    $cache[$moduleId] = $row ? (string)$row['course_id'] : null;
    return $cache[$moduleId];
}

/**
 * Masque les colonnes sensibles d'une ligne après lecture.
 * - profiles : email et mot de passe visibles seulement par le propriétaire ou un admin
 * - courses  : download_url réservé aux admins (et aux RPC dédiées)
 * - lessons  : contenu et vidéo réservés aux inscrits, sauf leçon d'aperçu
 */
function mask_row(string $table, array $row, ?array $user): array
{
    $admin = is_admin($user);

    if ($table === 'profiles') {
        unset($row['password_hash']);
        $isSelf = $user !== null && ($user['id'] ?? null) === ($row['id'] ?? null);
        if (!$admin && !$isSelf) {
            unset($row['email']);
        }
        return $row;
    }

    if ($table === 'courses') {
        if (!$admin) {
            unset($row['download_url']);
        }
        return $row;
    }

    if ($table === 'lessons') {
        if ($admin) {
            return $row;
        }
        $preview = !empty($row['is_preview']);
        $courseId = lesson_course_id((string)($row['module_id'] ?? ''));
        $hasAccess = $courseId !== null && in_array($courseId, enrolled_course_ids($user), true);
        if (!$preview && !$hasAccess) {
            $row['content'] = null;
            $row['video_url'] = null;
        }
        return $row;
    }

    if ($table === 'orders' && !$admin) {
        unset($row['stripe_checkout_session_id'], $row['stripe_payment_intent_id']);
        return $row;
    }

    return $row;
}
