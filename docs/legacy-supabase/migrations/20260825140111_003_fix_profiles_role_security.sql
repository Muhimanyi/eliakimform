/*
# Fix privilege escalation: protect profiles.role column

## Problem
The `profiles_update_own` RLS policy allowed users to UPDATE any column on their own row,
including `role`. A user could self-promote to admin via the data API.

## Changes
1. Revoke table-level UPDATE on `profiles` from `authenticated`.
2. Grant UPDATE only on user-editable columns: `full_name`, `avatar_url`.
   Column privileges are checked BEFORE policies, so even though the UPDATE policy
   still matches the row, the `role` column is no longer writable by non-admins.
3. Create `set_user_role(p_user uuid, p_role text)` — a SECURITY DEFINER function
   that verifies the CALLER is an admin (via `auth.uid()`, not a parameter) before
   changing a user's role. Revoke EXECUTE from `anon`; grant to `authenticated`.
4. The existing `profiles_update_own` policy stays — it still controls WHICH rows
   a user can touch (their own). Column grants control WHAT they can change.

## Security impact
- Users can no longer change their own `role` column through the data API.
- Only an existing admin can promote another user, and only through the RPC function.
- The `is_admin()` function used by all other RLS policies is now trustworthy.
*/

-- 1. Revoke broad UPDATE, grant only user-editable columns
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (full_name, avatar_url) ON public.profiles TO authenticated;

-- 2. SECURITY DEFINER function for admin-only role changes
CREATE OR REPLACE FUNCTION public.set_user_role(p_user uuid, p_role text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  -- Authorize the CALLER (derived from session, not a parameter)
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  -- Validate the role value
  IF p_role NOT IN ('user', 'admin') THEN
    RAISE EXCEPTION 'Invalid role';
  END IF;

  -- Perform the update
  UPDATE public.profiles SET role = p_role WHERE id = p_user;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_user_role(uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_user_role(uuid, text) TO authenticated;
