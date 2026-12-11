<?php
/**
 * Description des tables : colonnes autorisées, types et relations.
 * Sert d'allowlist : tout nom absent d'ici est refusé.
 */
declare(strict_types=1);

if (basename((string)($_SERVER['SCRIPT_FILENAME'] ?? '')) === basename(__FILE__)) {
    http_response_code(404);
    exit;
}

function schema_tables(): array
{
    static $tables = [
        'profiles' => [
            'id', 'email', 'password_hash', 'full_name', 'avatar_url', 'role', 'created_at',
        ],
        'categories' => [
            'id', 'name', 'slug', 'short_description', 'long_content', 'parent_id', 'image_url',
            'icon_name', 'position', 'is_featured', 'seo_title', 'meta_description', 'og_image',
            'created_at', 'updated_at',
        ],
        'instructors' => [
            'id', 'name', 'slug', 'bio', 'specialties', 'photo_url', 'position', 'seo_title',
            'meta_description', 'og_image', 'created_at', 'updated_at',
        ],
        'courses' => [
            'id', 'title', 'slug', 'subtitle', 'description', 'category_id', 'instructor_id',
            'level', 'language', 'duration_hours', 'price', 'old_price', 'image_url', 'status',
            'is_featured', 'is_new', 'position', 'seo_title', 'meta_description',
            'primary_keyword', 'secondary_keywords', 'canonical_url', 'og_title',
            'og_description', 'og_image', 'image_alt', 'video_proof_url', 'download_url',
            'created_at', 'updated_at',
        ],
        'modules' => ['id', 'course_id', 'title', 'position', 'created_at'],
        'lessons' => [
            'id', 'module_id', 'title', 'position', 'duration_minutes', 'content', 'video_url',
            'is_preview', 'created_at',
        ],
        'faqs' => ['id', 'course_id', 'category_id', 'question', 'answer', 'position', 'created_at'],
        'blog_posts' => [
            'id', 'title', 'slug', 'excerpt', 'content', 'category', 'author_name', 'image_url',
            'status', 'published_at', 'seo_title', 'meta_description', 'canonical_url',
            'og_image', 'created_at', 'updated_at',
        ],
        'reviews' => ['id', 'course_id', 'user_id', 'rating', 'comment', 'created_at'],
        'orders' => [
            'id', 'user_id', 'guest_email', 'total', 'status', 'delivery_method',
            'delivery_contact', 'delivery_status', 'stripe_checkout_session_id',
            'stripe_payment_intent_id', 'created_at',
        ],
        'order_items' => ['id', 'order_id', 'course_id', 'course_title', 'price', 'created_at'],
        'payments' => [
            'id', 'order_id', 'provider', 'amount', 'status', 'transaction_id', 'created_at',
        ],
        'enrollments' => ['id', 'user_id', 'course_id', 'created_at'],
    ];
    return $tables;
}

function schema_cols(string $table): array
{
    $tables = schema_tables();
    if (!isset($tables[$table])) {
        throw new ApiError('Table inconnue : ' . $table, 400);
    }
    return $tables[$table];
}

function schema_has_table(string $table): bool
{
    return isset(schema_tables()[$table]);
}

function schema_bool_cols(string $table): array
{
    static $map = [
        'categories' => ['is_featured'],
        'courses' => ['is_featured', 'is_new'],
        'lessons' => ['is_preview'],
    ];
    return $map[$table] ?? [];
}

function schema_json_cols(string $table): array
{
    static $map = [
        'instructors' => ['specialties'],
        'courses' => ['secondary_keywords'],
    ];
    return $map[$table] ?? [];
}

/**
 * Relations embarquées : nom demandé => table liée, sens et clés.
 * type "one"  : la clé étrangère est sur la table parente (local -> foreign)
 * type "many" : la clé étrangère est sur la table enfant (foreign pointe sur local)
 */
function schema_relations(string $table): array
{
    static $map = [
        'courses' => [
            'category' => ['table' => 'categories', 'type' => 'one', 'local' => 'category_id', 'foreign' => 'id'],
            'categories' => ['table' => 'categories', 'type' => 'one', 'local' => 'category_id', 'foreign' => 'id'],
            'instructor' => ['table' => 'instructors', 'type' => 'one', 'local' => 'instructor_id', 'foreign' => 'id'],
            'instructors' => ['table' => 'instructors', 'type' => 'one', 'local' => 'instructor_id', 'foreign' => 'id'],
            'modules' => ['table' => 'modules', 'type' => 'many', 'local' => 'id', 'foreign' => 'course_id'],
        ],
        'modules' => [
            'lessons' => ['table' => 'lessons', 'type' => 'many', 'local' => 'id', 'foreign' => 'module_id'],
        ],
        'enrollments' => [
            'course' => ['table' => 'courses', 'type' => 'one', 'local' => 'course_id', 'foreign' => 'id'],
            'courses' => ['table' => 'courses', 'type' => 'one', 'local' => 'course_id', 'foreign' => 'id'],
        ],
        'orders' => [
            'order_items' => ['table' => 'order_items', 'type' => 'many', 'local' => 'id', 'foreign' => 'order_id'],
            'profiles' => ['table' => 'profiles', 'type' => 'one', 'local' => 'user_id', 'foreign' => 'id'],
        ],
        'payments' => [
            'orders' => ['table' => 'orders', 'type' => 'one', 'local' => 'order_id', 'foreign' => 'id'],
        ],
        'reviews' => [
            'profiles' => ['table' => 'profiles', 'type' => 'one', 'local' => 'user_id', 'foreign' => 'id'],
        ],
    ];
    return $map[$table] ?? [];
}
