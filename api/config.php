<?php
/**
 * Configuration du serveur FormaHub.
 *
 * Ne mets jamais ce fichier dans un dépôt public : il contient des secrets
 * (clé Stripe, token d'installation). En production, crée plutôt un fichier
 * `config.local.php` à côté de celui-ci : ses valeurs écrasent celles d'ici.
 */

return [
    // URL publique du site, sans slash final. Sert aux retours Stripe.
    'site_url' => 'https://forma-hub.com',

    // Base SQLite. Doit être hors du dossier public ou protégée par .htaccess.
    'db_path' => __DIR__ . '/data/forma.sqlite',

    // Images importées depuis l'admin.
    'uploads_dir' => dirname(__DIR__) . '/uploads',
    'uploads_url' => '/uploads',

    // Stripe (tableau de bord Stripe > Développeurs > Clés API / Webhooks).
    // Tu peux aussi les mettre dans config.local.php.
    'stripe_secret' => '',
    'stripe_webhook_secret' => '',

    // Durée d'une session, en jours.
    'session_days' => 30,

    // Autorise la création du premier compte admin via /api/setup?token=...
    // CHANGE cette valeur avant la mise en ligne, puis laisse setup_install à false.
    'setup_token' => 'change-moi-token-forma-2026',
    'setup_install' => true,

    // Paiement minimum accepté, en euros.
    'min_amount' => 0.5,
];
