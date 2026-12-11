/*
# RGPD: Restrict access to profile emails

## Problem
The `profiles_read_all` RLS policy (`USING(true)`) let anyone — including
anonymous visitors — read every profile row, including the `email` column.
Emails are personal data under RGPD and must not be publicly exposed.

## Fix
Row-level policies decide WHICH rows are visible; they cannot restrict
columns. So we use column-level SELECT grants to protect `email`:

1. Revoke table-level SELECT on `profiles` from `anon` and `authenticated`.
2. Grant SELECT on public columns only: `id, full_name, avatar_url, role,
   created_at`. The `email` column is no longer readable through the Data API
   by regular users or anonymous visitors.
3. The existing `profiles_read_all` policy stays (`USING(true)`) — all rows
   remain visible for public columns (needed by the reviews join that
   displays `full_name`). Column privileges are checked BEFORE policies, so
   `email` is protected regardless.
4. Create `get_profile_emails(p_user_ids uuid[])` — a SECURITY DEFINER
   function that lets admins retrieve emails for a set of user IDs. Regular
   users get an error; the function checks `auth.uid()` (not a parameter).

## Impact on the app
- Users read their own email from the Supabase auth session (`session.user.email`),
  not from the `profiles` table.
- Admin pages fetch emails via the RPC function instead of a join.
- Reviews still show `full_name` (public column); no change needed.
*/

-- 1. Revoke table-level SELECT, grant column-level (excluding email)
REVOKE SELECT ON public.profiles FROM anon;
REVOKE SELECT ON public.profiles FROM authenticated;

GRANT SELECT (id, full_name, avatar_url, role, created_at) ON public.profiles TO anon;
GRANT SELECT (id, full_name, avatar_url, role, created_at) ON public.profiles TO authenticated;

-- 2. SECURITY DEFINER function for admin-only email retrieval
CREATE OR REPLACE FUNCTION public.get_profile_emails(p_user_ids uuid[])
RETURNS TABLE(user_id uuid, email text)
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT id, email FROM public.profiles
  WHERE id = ANY(p_user_ids);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_profile_emails(uuid[]) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_profile_emails(uuid[]) TO authenticated;
