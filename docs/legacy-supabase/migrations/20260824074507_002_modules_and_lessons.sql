/*
# Create modules and lessons tables

1. New Tables
- `modules` — represent a chapter/module within a course (e.g. "Module 1: Introduction").
  - `id` (uuid, PK)
  - `course_id` (uuid, FK → courses, ON DELETE CASCADE)
  - `title` (text, not null)
  - `position` (int, default 0, for ordering)
  - `created_at` (timestamptz)
- `lessons` — represent individual lessons within a module.
  - `id` (uuid, PK)
  - `module_id` (uuid, FK → modules, ON DELETE CASCADE)
  - `title` (text, not null)
  - `position` (int, default 0, for ordering)
  - `duration_minutes` (int, nullable)
  - `content` (text, nullable — written lesson content)
  - `video_url` (text, nullable — link to video)
  - `is_preview` (boolean, default false — if true, visible to non-enrolled users)
  - `created_at` (timestamptz)

2. Security
- RLS enabled on both tables.
- Public read (anon + authenticated) so course pages can display the programme.
- Admin-only write (insert/update/delete) using the existing is_admin() function.
- Indexes on course_id (modules) and module_id (lessons) for query performance.
*/

CREATE TABLE IF NOT EXISTS public.modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.modules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "modules_read" ON public.modules;
CREATE POLICY "modules_read"
ON public.modules FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "modules_admin_insert" ON public.modules;
CREATE POLICY "modules_admin_insert"
ON public.modules FOR INSERT
TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "modules_admin_update" ON public.modules;
CREATE POLICY "modules_admin_update"
ON public.modules FOR UPDATE
TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "modules_admin_delete" ON public.modules;
CREATE POLICY "modules_admin_delete"
ON public.modules FOR DELETE
TO authenticated USING (public.is_admin());

CREATE INDEX IF NOT EXISTS idx_modules_course_id ON public.modules(course_id);

CREATE TABLE IF NOT EXISTS public.lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id uuid NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  title text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  duration_minutes integer,
  content text,
  video_url text,
  is_preview boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lessons_read" ON public.lessons;
CREATE POLICY "lessons_read"
ON public.lessons FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "lessons_admin_insert" ON public.lessons;
CREATE POLICY "lessons_admin_insert"
ON public.lessons FOR INSERT
TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "lessons_admin_update" ON public.lessons;
CREATE POLICY "lessons_admin_update"
ON public.lessons FOR UPDATE
TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "lessons_admin_delete" ON public.lessons;
CREATE POLICY "lessons_admin_delete"
ON public.lessons FOR DELETE
TO authenticated USING (public.is_admin());

CREATE INDEX IF NOT EXISTS idx_lessons_module_id ON public.lessons(module_id);
