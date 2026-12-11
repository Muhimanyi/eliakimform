# FormaHub — Déploiement sur LWS Perso

Guide opérationnel pour mettre le site en ligne sur un hébergement mutualisé LWS,
sans serveur dédié et sans ouvrir de port.

Principe : **un dossier statique + un dossier PHP + un fichier SQLite**.
Pas de Node en production, pas de processus à lancer, pas de base à administrer.

---

## 1. Ce qui doit tourner sur l'hébergement

| Besoin | Détail | Sur LWS Perso |
|---|---|---|
| PHP | 8.0 ou plus (8.1 recommandé) | oui, réglable dans le panneau |
| `pdo_sqlite` | accès à la base | présent par défaut, à vérifier |
| `curl` | appels à Stripe | présent |
| `fileinfo` | contrôle du type des images | présent |
| Apache + `mod_rewrite` | `.htaccess`, URLs propres | présent |
| HTTPS | certificat | gratuit via Let's Encrypt dans le panneau LWS |

**Vérification immédiate** : après l'envoi des fichiers, ouvre
`https://ton-domaine.tld/api/health`. Tu dois voir :

```json
{"ok":true,"php":"8.4.25","sqlite":"3.53.4","tables":18}
```

Si tu vois `L'extension PHP pdo_sqlite est désactivée`, active-la dans
**Panneau LWS → Hébergement → PHP → Extensions**, ou demande au support.

---

## 2. Ce que tu envoies

Construis d'abord le site sur ta machine :

```bash
npm install
npm run build
```

Puis envoie ces éléments à la racine web (`public_html/`, parfois `www/` selon l'offre) :

```
public_html/
├── .htaccess              <- celui de la racine du projet
├── index.html             <- dist/index.html
├── assets/                <- dist/assets/  (js + css)
├── public/ contenu        <- favicon.svg, robots.txt
├── api/                   <- tout le dossier api/
│   ├── index.php
│   ├── config.php
│   ├── schema.sql
│   ├── .htaccess
│   ├── data/              <- vide au départ, inscriptible
│   └── lib/
└── uploads/               <- dossier vide + .htaccess
```

Points d'attention :
- `dist/` contient `index.html`, `assets/`, et les fichiers de `public/`. Envoie
  `dist/index.html` à la racine, et `dist/assets/` à la racine aussi.
- Garde le `.htaccess` de la racine : sans lui, les URLs comme `/formations/seo`
  renvoient 404 (pas de rechargement direct possible).
- Ne mets jamais `node_modules/`, `src/`, `supabase/` ni `docs/legacy-supabase/` en ligne.

### Droits des dossiers
- `api/data/` : écriture pour PHP (généralement `755`, sinon `775`).
- `uploads/` et `uploads/courses/` : écriture pour PHP.

Le fichier `api/data/forma.sqlite` est créé automatiquement au premier appel.
Son dossier est protégé par un `.htaccess` qui interdit le téléchargement.

---

## 3. Configuration

Édite `api/config.php` (ou crée `api/config.local.php` qui écrase les valeurs, mieux pour les
secrets) :

```php
<?php
return [
    'site_url'              => 'https://ton-domaine.tld',   // sans slash final
    'stripe_secret'         => 'sk_live_...',
    'stripe_webhook_secret' => 'whsec_...',
    'setup_token'           => 'une-longue-chaine-aleatoire',
    'setup_install'         => true,   // à passer à false après la création de l'admin
];
```

`site_url` sert aux retours Stripe (`/paiement/succes`, `/panier`). Une valeur fausse renvoie
l'acheteur sur un autre site après le paiement.

Le fichier `config.local.php` est déjà ignoré par `.gitignore`.

---

## 4. Créer le compte administrateur

Une seule fois, juste après l'envoi :

```bash
curl -X POST https://ton-domaine.tld/api/setup \
  -H "Content-Type: application/json" \
  -d '{"token":"une-longue-chaine-aleatoire","email":"toi@ton-domaine.tld","password":"mot-de-passe-solide"}'
```

Réponse attendue : `{"ok":true,...}`.

Ensuite, **obligatoirement** :
1. passe `setup_install` à `false` dans `api/config.php` ;
2. change `setup_token` (il ne sert plus, autant le rendre inutile).

Connecte-toi sur `/connexion` avec cet email et ce mot de passe, puis va sur `/admin`.

Le mot de passe doit faire 10 caractères minimum. Il est haché en base (bcrypt/argon2),
jamais stocké en clair.

---

## 5. Configurer Stripe

Dans le tableau de bord Stripe → **Développeurs → Webhooks → Ajouter un point de terminaison** :

- URL : `https://ton-domaine.tld/api/webhook`
- Événements à écouter :
  - `checkout.session.completed` (paiement réussi → accès débloqué)
  - `checkout.session.expired` (session abandonnée → commande annulée)
  - `charge.refunded` (remboursement → accès retiré)
- Copie la **clé de signature** (`whsec_...`) dans `api/config.php` → `stripe_webhook_secret`.

La clé secrète `sk_live_...` va dans `stripe_secret`. **Ces deux valeurs ne doivent jamais
apparaître dans le code du navigateur** : elles vivent uniquement dans `api/config.php`.

Pour tester sans argent réel, utilise les clés `sk_test_...` / `whsec_...` de mode test.

---

## 6. Variables d'environnement du front

Il n'y en a plus besoin. Le site appelle `/api` sur son propre domaine.

`.env` n'est plus utilisée en production. Si l'API est sur un autre domaine (rare), ajoute
`VITE_API_URL=https://api.ton-domaine.tld` **avant** `npm run build`.

`dist/` embarqué ne contient plus aucune clé Supabase.

---

## 7. Développement local

Deux terminaux :

```bash
# Terminal 1 : PHP (API + base SQLite locale)
php -S 127.0.0.1:8099 -t . api/index.php

# Terminal 2 : Vite
npm run dev
```

`vite.config.ts` redirige déjà `/api` et `/uploads` vers `127.0.0.1:8099`.
La base locale est `api/data/forma.sqlite` ; supprime ce fichier pour repartir de zéro.

Pour créer un admin en local, la même route `/setup` fonctionne :
`http://127.0.0.1:8099/api/setup?token=...` (en POST).

---

## 8. Après la mise en ligne — vérifications

À faire dans l'ordre, sur le site public :

1. `/api/health` répond `ok: true`.
2. `/` s'affiche, les images et le CSS se chargent (sinon : mauvais chemin d'`assets/`).
3. `/formations/seo` rechargé directement ne renvoie pas 404 (réécriture Apache OK).
4. `/admin` sans être connecté ne donne pas accès au back-office.
5. Connexion avec le compte admin, puis création d'une catégorie (écriture en base OK).
6. Import d'une image dans une formation (dossier `uploads/` inscriptible).
7. Un achat de test en mode Stripe test : redirection, retour sur `/paiement/succes`,
   commande visible dans `/admin/commandes` avec `paid`.
8. Un achat en **invité** : la commande arrive avec l'email invité.
9. Un visiteur non connecté ne voit pas les formations en brouillon.
10. Un fichier `.sqlite` dans `api/data/` n'est pas téléchargeable
    (`https://ton-domaine.tld/api/data/forma.sqlite` doit renvoyer 403).

### En cas d'erreur 500 sur tout le site
- Le plus souvent : la directive `Options -Indexes` n'est pas autorisée sur l'offre.
  Ouvre le `.htaccess` et supprime la ligne `Options -Indexes` (elle est en tête).
- Vérifie aussi que `mod_rewrite` est actif (LWS l'active par défaut).
- Regarde les logs : panneau LWS → **Logs** → `error_log`.

---

## 9. Sauvegarde

La base est un simple fichier : `api/data/forma.sqlite`.

SQLite tourne en mode WAL : à côté du `.sqlite` il peut y avoir `forma.sqlite-wal` et
`forma.sqlite-shm`. **Copie les trois ensemble**, sinon tu perds les dernières écritures.

Les images sont dans `uploads/`.

Sauvegarde recommandée :
1. une fois par jour, télécharge `api/data/forma.sqlite*` et `uploads/` par FTP ;
2. garde au moins 7 copies datées, hors de l'hébergement.

Restauration : remets les trois fichiers au même endroit, et les images dans `uploads/`.
Aucune commande à lancer.

---

## 10. Mise à jour du site

1. Sur ta machine : `npm run build`.
2. Envoie le nouveau `index.html` et le nouveau dossier `assets/`.
3. Si la partie serveur a changé : envoie `api/` (sauf `api/data/` et `api/config.local.php`).
4. Vide le cache du navigateur (les noms de fichiers JS/CSS changent à chaque build).

Si le schéma SQLite change un jour : incrémente `PRAGMA user_version` dans `api/lib/bootstrap.php`
et ajoute la migration correspondante. Le schéma actuel correspond à la version 1.

---

## 11. Retour arrière

- **Code** : garde l'ancien `index.html` + `assets/` dans un dossier daté ; remets-les en cas de
  problème.
- **Base** : remets la sauvegarde des trois fichiers `.sqlite*`.
- **Stripe** : désactive le webhook dans le tableau de bord si les paiements ne doivent plus
  être enregistrés.

Aucune migration destructive n'est faite automatiquement : `schema.sql` utilise
`CREATE TABLE IF NOT EXISTS`.

---

## 12. Checklist finale

- [ ] `pdo_sqlite` actif et `/api/health` en `ok: true`
- [ ] `site_url` correct dans `api/config.php`
- [ ] clés Stripe `live` en place, webhook `/api/webhook` créé avec les 3 événements
- [ ] compte admin créé, `setup_install` passé à `false`
- [ ] `api/data/` et `uploads/` inscriptibles
- [ ] `.htaccess` de la racine en place (rechargement direct des URLs OK)
- [ ] `api/data/forma.sqlite` non téléchargeable
- [ ] HTTPS actif et redirection HTTP → HTTPS
- [ ] achat test réussi, commande `paid`, accès débloqué
- [ ] sauvegarde des trois fichiers `.sqlite*` testée
