/*
# RGPD: durcissement final des profils et de la fonction de récupération des e-mails

## Problème
La migration 010 avait déjà restreint la lecture de la colonne `email` de la
table `profiles` via des privilèges au niveau colonne. Deux lacunes
subsistaient :

1. La fonction `get_profile_emails(uuid[])` (SECURITY DEFINER, admin-only)
   restait exécutable par le rôle PUBLIC : n'importe quel visiteur anonyme
   pouvait tenter de l'appeler. Le contrôle interne (`role = 'admin'`) bloque
   les non-admins, mais l'exécution doit aussi être réservée aux utilisateurs
   authentifiés.
2. Des privilèges superflus (REFERENCES, TRUNCATE) étaient accordés à anon et
   authenticated sur `profiles`.

## Changements
1. Retrait de l'exécution de `get_profile_emails` au rôle PUBLIC et à anon ;
   exécution accordée uniquement à `authenticated`.
2. Retrait des privilèges REFERENCES et TRUNCATE sur `profiles` pour anon et
   authenticated.

## Sécurité
- La colonne `email` de `profiles` reste lisible uniquement par postgres /
  service_role, et par les admins via la fonction dédiée.
- Seuls les utilisateurs authentifiés peuvent appeler la fonction, et seuls
  les admins obtiennent un résultat ; les autres reçoivent une erreur.
*/

REVOKE EXECUTE ON FUNCTION public.get_profile_emails(uuid[]) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_profile_emails(uuid[]) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_profile_emails(uuid[]) TO authenticated;

-- Retrait des privilèges superflus sur profiles
REVOKE REFERENCES ON public.profiles FROM anon;
REVOKE TRUNCATE ON public.profiles FROM anon;
REVOKE REFERENCES ON public.profiles FROM authenticated;
REVOKE TRUNCATE ON public.profiles FROM authenticated;