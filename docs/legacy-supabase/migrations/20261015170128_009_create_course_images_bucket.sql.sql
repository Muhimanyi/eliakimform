/*
# Create Supabase Storage bucket for course images

1. Purpose
   - Provides permanent storage for course thumbnail/cover images uploaded from the admin panel.
   - Images are publicly readable (needed for course cards and detail pages).
   - Only authenticated users can upload, update, and delete images (admin-only in practice via the admin UI).

2. New Storage Bucket
   - `course-images` — public bucket (public read, authenticated write)

3. Storage Policies (RLS on storage.objects)
   - SELECT: public (anon + authenticated) — anyone can view course images
   - INSERT: authenticated only — only logged-in users can upload
   - UPDATE: authenticated only — only logged-in users can replace
   - DELETE: authenticated only — only logged-in users can remove

4. Notes
   - The bucket is marked public so images are accessible via their public URL without signed tokens.
   - Write access is restricted to authenticated users. The admin panel requires admin role, providing an additional layer of control in the UI.
*/

INSERT INTO storage.buckets (id, name, public)
VALUES ('course-images', 'course-images', true)
ON CONFLICT (id) DO NOTHING;

-- SELECT: anyone can read course images
DROP POLICY IF EXISTS "public_read_course_images" ON storage.objects;
CREATE POLICY "public_read_course_images"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'course-images');

-- INSERT: authenticated users can upload
DROP POLICY IF EXISTS "auth_insert_course_images" ON storage.objects;
CREATE POLICY "auth_insert_course_images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'course-images');

-- UPDATE: authenticated users can replace
DROP POLICY IF EXISTS "auth_update_course_images" ON storage.objects;
CREATE POLICY "auth_update_course_images"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'course-images')
WITH CHECK (bucket_id = 'course-images');

-- DELETE: authenticated users can remove
DROP POLICY IF EXISTS "auth_delete_course_images" ON storage.objects;
CREATE POLICY "auth_delete_course_images"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'course-images');