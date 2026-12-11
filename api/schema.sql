-- FormaHub — schéma SQLite
-- Traduction du schéma Postgres d'origine. Les règles d'accès ne sont plus
-- dans la base (pas de RLS) : elles sont dans api/lib/rules.php.

CREATE TABLE IF NOT EXISTS profiles (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  full_name     TEXT,
  avatar_url    TEXT,
  role          TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS login_attempts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  email      TEXT NOT NULL,
  ip         TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_attempts ON login_attempts(email, ip, created_at);

CREATE TABLE IF NOT EXISTS categories (
  id                TEXT PRIMARY KEY,
  name              TEXT NOT NULL,
  slug              TEXT NOT NULL UNIQUE,
  short_description TEXT,
  long_content      TEXT,
  parent_id         TEXT REFERENCES categories(id) ON DELETE SET NULL,
  image_url         TEXT,
  icon_name         TEXT,
  position          INTEGER NOT NULL DEFAULT 0,
  is_featured       INTEGER NOT NULL DEFAULT 0,
  seo_title         TEXT,
  meta_description  TEXT,
  og_image          TEXT,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS instructors (
  id               TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  slug             TEXT NOT NULL UNIQUE,
  bio              TEXT,
  specialties      TEXT NOT NULL DEFAULT '[]',  -- tableau JSON
  photo_url        TEXT,
  position         INTEGER NOT NULL DEFAULT 0,
  seo_title        TEXT,
  meta_description TEXT,
  og_image         TEXT,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS courses (
  id                  TEXT PRIMARY KEY,
  title               TEXT NOT NULL,
  slug                TEXT NOT NULL UNIQUE,
  subtitle            TEXT,
  description         TEXT,
  category_id         TEXT REFERENCES categories(id) ON DELETE SET NULL,
  instructor_id       TEXT REFERENCES instructors(id) ON DELETE SET NULL,
  level               TEXT NOT NULL DEFAULT 'débutant'
                      CHECK (level IN ('débutant','intermédiaire','avancé','tous niveaux')),
  language            TEXT NOT NULL DEFAULT 'français',
  duration_hours      REAL,
  price               REAL NOT NULL DEFAULT 0,
  old_price           REAL,
  image_url           TEXT,
  status              TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  is_featured         INTEGER NOT NULL DEFAULT 0,
  is_new              INTEGER NOT NULL DEFAULT 0,
  position            INTEGER NOT NULL DEFAULT 0,
  seo_title           TEXT,
  meta_description    TEXT,
  primary_keyword     TEXT,
  secondary_keywords  TEXT NOT NULL DEFAULT '[]', -- tableau JSON
  canonical_url       TEXT,
  og_title            TEXT,
  og_description      TEXT,
  og_image            TEXT,
  image_alt           TEXT,
  video_proof_url     TEXT,
  download_url        TEXT,                       -- privé, jamais renvoyé en public
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_courses_category ON courses(category_id);
CREATE INDEX IF NOT EXISTS idx_courses_instructor ON courses(instructor_id);
CREATE INDEX IF NOT EXISTS idx_courses_status ON courses(status);

CREATE TABLE IF NOT EXISTS modules (
  id         TEXT PRIMARY KEY,
  course_id  TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  position   INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_modules_course ON modules(course_id);

CREATE TABLE IF NOT EXISTS lessons (
  id               TEXT PRIMARY KEY,
  module_id        TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
  title            TEXT NOT NULL,
  position         INTEGER NOT NULL DEFAULT 0,
  duration_minutes INTEGER,
  content          TEXT,
  video_url        TEXT,
  is_preview       INTEGER NOT NULL DEFAULT 0,
  created_at       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_lessons_module ON lessons(module_id);

CREATE TABLE IF NOT EXISTS faqs (
  id          TEXT PRIMARY KEY,
  course_id   TEXT REFERENCES courses(id) ON DELETE CASCADE,
  category_id TEXT REFERENCES categories(id) ON DELETE CASCADE,
  question    TEXT NOT NULL,
  answer      TEXT NOT NULL,
  position    INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS blog_posts (
  id               TEXT PRIMARY KEY,
  title            TEXT NOT NULL,
  slug             TEXT NOT NULL UNIQUE,
  excerpt          TEXT,
  content          TEXT,
  category         TEXT,
  author_name      TEXT,
  image_url        TEXT,
  status           TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  published_at     TEXT,
  seo_title        TEXT,
  meta_description TEXT,
  canonical_url    TEXT,
  og_image         TEXT,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reviews (
  id         TEXT PRIMARY KEY,
  course_id  TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  rating     INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reviews_course ON reviews(course_id);

CREATE TABLE IF NOT EXISTS orders (
  id                          TEXT PRIMARY KEY,
  user_id                     TEXT REFERENCES profiles(id) ON DELETE CASCADE,
  guest_email                 TEXT,
  total                       REAL NOT NULL DEFAULT 0,
  status                      TEXT NOT NULL DEFAULT 'pending'
                              CHECK (status IN ('pending','paid','cancelled','refunded')),
  delivery_method             TEXT CHECK (delivery_method IS NULL OR delivery_method IN ('telegram','email')),
  delivery_contact            TEXT,
  delivery_status             TEXT NOT NULL DEFAULT 'pending'
                              CHECK (delivery_status IN ('pending','sent','failed')),
  stripe_checkout_session_id  TEXT,
  stripe_payment_intent_id    TEXT,
  created_at                  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_stripe ON orders(stripe_checkout_session_id);

CREATE TABLE IF NOT EXISTS order_items (
  id           TEXT PRIMARY KEY,
  order_id     TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  course_id    TEXT REFERENCES courses(id) ON DELETE SET NULL,
  course_title TEXT,
  price        REAL NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS payments (
  id             TEXT PRIMARY KEY,
  order_id       TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  provider       TEXT,
  amount         REAL NOT NULL DEFAULT 0,
  status         TEXT NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending','succeeded','failed','refunded')),
  transaction_id TEXT,
  created_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);

CREATE TABLE IF NOT EXISTS enrollments (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  course_id  TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  UNIQUE (user_id, course_id)
);
CREATE INDEX IF NOT EXISTS idx_enrollments_user ON enrollments(user_id);

CREATE TABLE IF NOT EXISTS stripe_events (
  id          TEXT PRIMARY KEY,
  type        TEXT,
  received_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS login_attempts_reset (id INTEGER PRIMARY KEY);
