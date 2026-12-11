/*
# Harden anon privileges on profiles

Revoke UPDATE/DELETE/INSERT on profiles from anon (defense-in-depth).
Anon already can't use these because RLS policies are authenticated-only,
but removing the grants eliminates any surface if a policy is accidentally
widened later.
*/

REVOKE UPDATE ON public.profiles FROM anon;
REVOKE DELETE ON public.profiles FROM anon;
REVOKE INSERT ON public.profiles FROM anon;
