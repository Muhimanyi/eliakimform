/*
# Fonction admin : lecture des liens de téléchargement de toutes les formations

## Pourquoi
`download_url` est désormais masqué en lecture au niveau colonne pour anon et
authenticated (migration 012). L'interface d'administration, qui utilise la
même clé publique, ne peut donc plus lire ces liens via une simple requête.
Elle doit les récupérer via une fonction SECURITY DEFINER qui vérifie le rôle
admin de l'appelant (auth.uid(), jamais un paramètre).

## Changements
- Nouvelle fonction `get_all_download_links()` : renvoie course_id et
  download_url de toutes les formations, uniquement pour les admins.
- Exécution réservée à `authenticated` (retrait de PUBLIC et anon).

## Sécurité
- Un non-admin authentifié qui l'appelle reçoit une erreur.
- Aucun autre changement : politiques et privilèges existants inchangés.
*/

CREATE OR REPLACE FUNCTION public.get_all_download_links()
RETURNS TABLE (course_id uuid, download_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id, c.download_url
  FROM public.courses c
  WHERE EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'admin'
  );
$$;

REVOKE EXECUTE ON FUNCTION public.get_all_download_links() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_all_download_links() TO authenticated;