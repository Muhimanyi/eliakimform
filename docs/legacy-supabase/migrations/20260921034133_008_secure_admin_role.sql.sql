/*
# Sécuriser le rôle admin — empêcher l'auto-escalade

## Problème
La policy `profiles_update_own` permet à un utilisateur connecté de modifier
toutes les colonnes de son propre profil, y compris la colonne `role`. Un
utilisateur malveillant pourrait donc se donner le rôle 'admin' lui-même via
une simple requête Supabase depuis le navigateur.

## Solution
1. Révoquer les privilèges UPDATE sur la colonne `role` pour les rôles
   `anon` et `authenticated` — empêche la modification du rôle via le
   client Supabase (anon key).
2. Garder la policy `profiles_update_own` pour que les utilisateurs puissent
   toujours modifier leur nom et avatar.
3. Le rôle ne peut désormais être modifié que via la service role key
   (côté serveur / admin Supabase), qui bypass RLS.

## Modifications
- `REVOKE UPDATE (role) ON profiles FROM anon, authenticated`
- La policy existante reste en place mais le privilège colonne empêche
  la modification du rôle même si la policy l'autorise.
*/

REVOKE UPDATE (role) ON public.profiles FROM anon, authenticated;
