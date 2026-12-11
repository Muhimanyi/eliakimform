# FormaHub — Compréhension du projet

Document de référence : ce qu'est le projet, comment il fonctionne, où se trouve chaque chose,
et ce qui a changé avec la migration vers SQLite.

Dernière mise à jour : 11 décembre 2026 (migration SQLite + corrections de sécurité).

---

## 1. En une phrase

FormaHub est une **marketplace de formations en ligne francophones**. C'est une application
**React (Vite + TypeScript + Tailwind)** servie en statique, plus une **API PHP 8 + SQLite**
dans le dossier `api/`, qui encaisse les paiements avec **Stripe Checkout**.

Le catalogue, le blog et les formateurs sont publics. L'administration se fait depuis `/admin`,
protégée par un rôle vérifié **côté serveur**. Le contenu payant n'est pas lu en ligne : après
paiement, l'acheteur reçoit un **lien de téléchargement** ou une livraison par **Telegram ou email**.

---

## 2. Stack technique

| Couche | Technologie | Version |
|---|---|---|
| Interface | React | 18.3 |
| Build | Vite | 5.4 |
| Langage | TypeScript | 5.5 |
| Style | Tailwind CSS | 3.4 |
| Routes | react-router-dom | 7.18 |
| Icônes | lucide-react | 0.446 |
| Serveur | PHP | 8.0+ (testé 8.4) |
| Base de données | SQLite (PDO) | 3.35+ |
| Paiement | Stripe Checkout + webhook | API REST |

**Plus de Supabase, plus de Postgres, plus de Node en production.**

Le navigateur ne parle jamais à la base. Il appelle `/api/...`, et c'est PHP qui décide de ce qui
est lisible ou modifiable. Il n'y a donc plus de politique RLS à maintenir : les règles sont dans
`api/lib/rules.php`, en clair, au même endroit.

Les migrations SQL et les Edge Functions d'origine sont conservées dans `docs/legacy-supabase/`
pour mémoire seulement. **Elles ne sont plus utilisées.**

---

## 3. Arborescence

```
.
├── index.html                  # page hôte (titre + Open Graph par défaut)
├── package.json                # dev / build / preview / lint / typecheck
├── vite.config.ts              # alias "@", proxy /api vers PHP en dev
├── .htaccess                   # SPA + en-têtes de sécurité + cache
├── public/                     # favicon, robots.txt
├── src/
│   ├── main.tsx                # point d'entrée
│   ├── App.tsx                 # AuthProvider > CartProvider > Router
│   ├── index.css               # classes .btn-primary, .card, .input...
│   ├── components/             # Header, Footer, cartes, upload, lecteur vidéo
│   ├── lib/
│   │   ├── api.ts              # client de l'API (requêtes, auth, images)
│   │   ├── supabase.ts         # simple ré-export de api.ts (nom historique)
│   │   ├── auth-context.tsx    # session + profil + rôle admin
│   │   ├── cart-context.tsx    # panier (localStorage)
│   │   └── seo.ts              # title, Open Graph, JSON-LD
│   ├── pages/                  # pages publiques + admin/
│   └── types/index.ts          # types métier
├── api/
│   ├── index.php               # routeur unique de l'API
│   ├── config.php              # site_url, chemins, clés Stripe, tokens
│   ├── schema.sql              # schéma SQLite (créé au premier appel)
│   ├── .htaccess               # tout passe par index.php
│   ├── data/                   # forma.sqlite + .htaccess interdisant l'accès
│   └── lib/
│       ├── bootstrap.php       # PDO, sessions, JSON, utilitaires
│       ├── schema.php          # allowlist des tables, colonnes, relations
│       ├── rules.php           # règles de lecture et d'écriture
│       ├── query.php           # moteur de requêtes
│       └── handlers.php        # comptes, RPC, images, Stripe
├── uploads/                    # images importées (PHP interdit d'exécution)
└── docs/
    ├── COMPREHENSION-PROJET.md # ce document
    ├── DEPLOIEMENT.md          # mise en ligne sur LWS
    └── legacy-supabase/        # ancien backend, non utilisé
```

---

## 4. Modèle de données

13 tables SQLite, définies dans `api/schema.sql`. Elles sont créées automatiquement au premier
appel (`PRAGMA user_version` sert de version de schéma).

### Contenu public
- **categories** — catégories, auto-référencées (`parent_id`), champs SEO.
- **instructors** — formateurs : `name`, `slug`, `bio`, `specialties` (JSON), `photo_url`.
- **courses** — formations : `price`, `old_price`, `level`, `language`, `duration_hours`,
  `status` (`draft` | `published`), `is_featured`, `is_new`, `position`, image, champs SEO,
  plus `video_proof_url` (publique) et `download_url` (**privée**).
- **modules** → **lessons** — programme : `title`, `content`, `video_url`, `is_preview`,
  `duration_minutes`.
- **faqs** — questions fréquentes, liées à une formation ou à une catégorie.
- **blog_posts** — articles : `slug`, `content`, `status`, `published_at`, champs SEO.

### Commerce
- **orders** — `user_id` (NULL en commande invité), `guest_email`, `total`, `status`,
  `delivery_method`, `delivery_contact`, `delivery_status`, `stripe_checkout_session_id`,
  `stripe_payment_intent_id`.
- **order_items** — lignes de commande, prix figé au moment de l'achat.
- **payments** — paiement Stripe : `provider`, `amount`, `status`, `transaction_id`.
- **enrollments** — accès d'un utilisateur à une formation (unique par paire).
- **reviews** — avis notés 1 à 5.
- **profiles** — compte : `email`, `password_hash`, `full_name`, `avatar_url`, `role`.

### Tables techniques
- **sessions** — jetons de session (empreinte SHA-256 seulement, jamais le jeton en clair).
- **login_attempts** — limitation des tentatives de connexion.
- **stripe_events** — idempotence des webhooks (un traitement par événement Stripe).

### Différences avec l'ancien schéma Postgres
| Postgres | SQLite |
|---|---|
| `uuid` | `TEXT` (UUID v4 généré en PHP) |
| `timestamptz` | `TEXT` ISO 8601 UTC (`2026-12-11T13:00:00Z`) |
| `boolean` | `INTEGER` 0/1, reconverti en booléen dans les réponses |
| `text[]` (`specialties`, `secondary_keywords`) | texte JSON, reconverti en tableau |
| `auth.users` | table `profiles` (email + `password_hash`) |
| RLS + `SECURITY DEFINER` | fonctions PHP dans `api/lib/rules.php` |

### Fonctions serveur (remplacent les RPC SQL)
| Fonction | Rôle | Qui peut l'appeler |
|---|---|---|
| `get_my_download_links` | liens privés des formations achetées **et payées** | connecté |
| `get_all_download_links` | tous les liens privés | admin |
| `get_profile_emails` | emails clients (allowlist d'identifiants) | admin |
| `get_order_by_stripe_session` | statut d'une commande via `session_id`, contact masqué | public |
| `set_user_role` | promotion/rétrogradation | admin |

---

## 5. Routes et pages

| Route | Page | Accès |
|---|---|---|
| `/` | `HomePage` | public |
| `/formations` | `CatalogPage` (filtres, recherche) | public |
| `/formations/:slug` | `CategoryPage` | public |
| `/formation/:slug` | `CourseDetailPage` | public |
| `/formateurs`, `/formateur/:slug` | listes et fiche formateur | public |
| `/blog`, `/blog/:slug` | blog | public |
| `/recherche?q=` | `SearchPage` | public |
| `/panier` | `CartPage` | public |
| `/checkout` | `CheckoutPage` | public (invité autorisé) |
| `/paiement/succes`, `/paiement/annule` | retour Stripe | public |
| `/connexion` | `AuthPage` | public |
| `/compte`, `/mes-formations` | espace client | connecté |
| `/a-propos`, `/contact`, `/cgv`, `/confidentialite`, … | pages statiques | public |
| `/admin/*` | back-office | rôle `admin` |

Le menu admin est masqué côté client, mais la vraie barrière est le serveur : toute écriture
non autorisée renvoie `403` avant d'atteindre SQLite.

---

## 6. Parcours fonctionnels

### 6.1 Inscription / connexion
`AuthPage` appelle `api.auth.signUp` / `signInWithPassword`, donc `POST /api/auth/register` ou
`/auth/login`. PHP vérifie l'email, hache le mot de passe (`password_hash`), crée la ligne
`profiles` et ouvre une session.

La session est un **cookie `HttpOnly` + `SameSite=Lax`** (nom `forma_sid`), valable 30 jours.
Aucun jeton n'est stocké dans `localStorage` : JavaScript ne peut pas le lire. `AuthProvider`
récupère la session via `GET /api/auth/me`, charge le profil, et expose `isAdmin`.

Dix échecs de connexion en dix minutes (même email + même IP) bloquent les tentatives suivantes.

### 6.2 Panier
`CartProvider` stocke `{courseId, title, slug, price, imageUrl}` dans `localStorage`
(clé `formahub_cart`). Le prix affiché vient du navigateur, mais **il n'est jamais utilisé pour
le paiement** : le serveur relit les prix en base.

### 6.3 Commande et paiement
1. `CheckoutPage` valide le contact (Telegram `^[a-zA-Z0-9_]{5,32}$` ou email) et l'email invité.
2. `POST /api/checkout` avec `items[]`, `delivery_method`, `delivery_contact`, `guest_email`.
3. PHP relit les formations en base, refuse un brouillon, calcule le total, crée la commande
   `pending`, ses lignes et la ligne `payments` **dans une transaction**, puis crée la session
   Stripe Checkout.
4. Si Stripe refuse, la commande passe à `cancelled` : aucune commande fantôme.
5. Le navigateur vide le panier et redirige vers Stripe.
6. `POST /api/webhook` vérifie la signature, enregistre l'événement (idempotence), puis **dans une
   seule transaction** : commande `paid`, paiement `succeeded`, inscriptions créées. En cas
   d'erreur, tout est annulé et Stripe réessaie.
7. `PaymentSuccessPage` interroge `GET /api/payment-status` toutes les 1,5 s (10 essais).
8. `/mes-formations` appelle `get_my_download_links` : le lien privé n'est renvoyé que si
   l'utilisateur a une inscription **et** une commande `paid` sur ce cours.
9. Les invités n'ont pas d'espace client : la livraison est manuelle via `AdminOrders`.
   Si l'email invité correspond à un compte existant, le compte est inscrit automatiquement.

### 6.4 Images
`ImageUpload` envoie le fichier à `POST /api/upload` (multipart). PHP vérifie le **rôle admin**,
la taille (5 Mo) et le type réel du fichier (`finfo`, pas l'extension), renomme le fichier de
façon aléatoire et l'écrit dans `uploads/courses/`. Seuls JPG, PNG et WebP passent.
Aucun PHP ne peut s'exécuter dans `uploads/` (voir `uploads/.htaccess`).

### 6.5 SEO
`useSEO` met à jour `document.title`, les balises Open Graph/Twitter, la canonical, `robots` et
injecte du JSON-LD (Course, BreadcrumbList). C'est du SEO **côté client** : le HTML servi est
celui de `index.html`, identique pour toutes les URL. Les robots qui n'exécutent pas JavaScript
voient une page vide. C'est le principal défaut restant (voir §8).

---

## 7. Fonctionnement du serveur

### Une seule route
`api/index.php` reçoit tout. Le chemin demandé est comparé à une liste fermée :
`/q`, `/auth/*`, `/rpc/*`, `/upload`, `/checkout`, `/webhook`, `/payment-status`,
`/admin/set-role`, `/setup`, `/health`. Tout le reste renvoie 404.

### Le moteur de requêtes (`api/lib/query.php`)
Le client envoie une **description JSON** (`{op, table, select, filters, order, limit}`), jamais
du SQL. Le serveur :
1. vérifie que la table existe (`schema_tables()`) ;
2. vérifie le droit de lecture (`read_scope()`) et ajoute ses propres filtres
   (ex. un visiteur ne voit que les formations `published`) ;
3. valide chaque colonne contre une allowlist ;
4. construit une requête préparée (aucune concaténation de valeur) ;
5. charge les relations demandées (`category:categories(*)`, `order_items(*)`…) avec les mêmes
   règles ;
6. masque les colonnes sensibles (`mask_row()`).

Une mise à jour ou une suppression sans filtre est refusée : impossible de vider une table.

### Règles d'écriture
| Table | Qui peut écrire |
|---|---|
| categories, instructors, courses, modules, lessons, faqs, blog_posts | admin |
| reviews | l'auteur de l'avis (`user_id` imposé par le serveur) |
| profiles | chacun ses `full_name` / `avatar_url` ; admin tout sauf `role` |
| orders | admin, et seulement `delivery_status` / `delivery_method` / `delivery_contact` |
| payments, order_items, enrollments | serveur et webhook uniquement |

---

## 8. Sécurité : les failles de l'ancienne version

Les douze failles du rapport précédent venaient toutes du fait que le navigateur parlait
directement à Postgres, et que trois politiques RLS étaient mal écrites. Avec un serveur PHP,
ces failles ne peuvent plus exister. Voici ce qui a changé concrètement :

| # | Faille d'origine | État | Comment |
|---|---|---|---|
| F1 | toutes les commandes Stripe lisibles par n'importe qui | **corrigée** | `orders` : `user_id = moi` ou admin. Le statut passe par un endpoint dédié |
| F2 | paiement contournable (commande `paid` + inscription libre) | **corrigée** | insertion dans `orders`/`enrollments`/`payments` refusée au client ; tout passe par `/checkout` et le webhook |
| F3 | écriture libre dans le bucket d'images | **corrigée** | `POST /api/upload` exige le rôle admin, vérifie le MIME réel et la taille |
| F4 | contenu payant des leçons lisible par tous | **corrigée** | `content` et `video_url` renvoyés `null` hors aperçu, sauf admin ou inscrit |
| F5 | création de commandes en masse | **corrigée** | plus de clé anonyme ; `/checkout` valide les entrées et ne crée qu'une commande par appel |
| F6 | auto-promotion via `INSERT` sur `profiles` | **corrigée** | jamais d'insertion cliente dans `profiles` ; `role` retiré de toute écriture cliente |
| F7 | fuite d'infos via `session_id` | **réduite** | contact masqué (`ab***@domaine`), réponse limitée au statut |
| F8 | injection dans les filtres de recherche | **corrigée** | filtres construits en JSON, colonnes en allowlist, requêtes préparées |
| F9 | avis sans achat vérifié | **partielle** | `user_id` imposé par le serveur ; l'achat n'est pas encore exigé |
| F10 | `anon` accepté comme jeton | **corrigée** | plus de jeton : cookie de session signé côté serveur |
| F11 | fonctions `SECURITY DEFINER` fragiles | **corrigée** | plus de SQL dynamique côté client, règles en PHP |
| F12 | en-têtes, `.env.example`, throttle | **partielle** | en-têtes dans `.htaccess`, throttle de connexion, `.env` remplacé par `api/config.php` |

### Protections en place
- Mots de passe : `password_hash` (bcrypt/argon2 selon PHP), re-hachage automatique.
- Session : jeton aléatoire 256 bits, **seule son empreinte** est stockée ; cookie `HttpOnly`,
  `SameSite=Lax`, `Secure` en HTTPS.
- Écriture : `Origin` vérifié sur toute requête non-GET (anti-CSRF en plus de `SameSite`).
- SQL : requêtes préparées partout, noms de tables et de colonnes en allowlist stricte.
- Téléversement : MIME réel, taille, nom aléatoire, dossier sans exécution PHP.
- Stripe : signature du webhook vérifiée (HMAC + fenêtre de 5 minutes), idempotence par
  événement, prix relus en base.
- Erreurs : message générique au client, détail dans `error_log` PHP seulement.
- `.htaccess` : `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, accès refusé à
  `api/data/` et `api/lib/`.

### Ce qui reste à faire
1. **Avis** : exiger une inscription payée pour publier un avis (F9).
2. **Faux avis** : `CourseReviews` affiche encore trois avis inventés quand il n'y a aucun avis
   réel, avec la mention « Avis vérifiés ». À supprimer (trompeur, contraire au droit de la
   consommation).
3. **Réinitialisation du mot de passe** : pas encore d'envoi d'email. À ajouter avec un service
   d'envoi (Brevo, Mailjet…) ou à faire manuellement par l'admin.
4. **CSP** : ajouter une `Content-Security-Policy` quand les domaines Stripe et éventuels
   scripts tiers seront figés.

---

## 9. Fonctionnement et qualité du code

### Ce qui est bien fait
- Aucun prix client n'est fait confiance pour le paiement ; total recalculé en base.
- Aucun secret dans le bundle : ni clé Stripe, ni accès base.
- Un seul point d'entrée serveur, une seule couche de règles, faciles à auditer.
- Écritures Stripe atomiques (transaction SQLite) : plus de commande payée sans accès.
- Validation stricte des entrées (email, Telegram, MIME, montant minimum).

### Défauts constatés
1. **SEO côté client uniquement** : le HTML est le même pour toutes les URL. Pour du contenu
   indexable, il faudra du rendu serveur ou du pré-rendu.
2. **`index.html` garde le titre et l'image Open Graph de démonstration** (« Francophone Course
   Marketplace SEO Architecture », image `bolt.new`).
3. **`robots.txt` annonce `/sitemap.xml`, mais aucun sitemap n'existe** (404).
4. **`AdminPayments`** fonctionne désormais (email lisible par l'admin), mais la page ne teste
   pas les erreurs de requête.
5. **Écritures admin** : la plupart des `update`/`delete` ignorent toujours l'erreur renvoyée.
6. **Pas de tests automatisés** et pas de linter dans une CI.
7. **`npm run typecheck`** ne signale plus d'erreur (0 au 11/12/2026), mais rien ne l'exécute
   automatiquement avant un build.

---

## 10. Résumé pour décider

- Le produit est **complet côté parcours** : catalogue, blog, panier, Stripe, espace client,
  livraison, back-office.
- Le socle est maintenant **simple et vérifiable** : un dossier statique, un dossier PHP, un
  fichier SQLite. Pas de serveur à administrer, pas de politique RLS à comprendre.
- Les failles critiques (commandes lisibles, paiement contournable, bucket ouvert, contenu payant
  exposé) sont **fermées par construction**.
- Restent des points **non bloquants** : faux avis, mot de passe oublié, SEO rendu côté client,
  sitemap, titre par défaut.
- Le déploiement sur LWS Perso est décrit dans `docs/DEPLOIEMENT.md`.
