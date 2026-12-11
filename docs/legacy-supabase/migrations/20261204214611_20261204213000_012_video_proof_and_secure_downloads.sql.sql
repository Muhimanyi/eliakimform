/*
# Preuves vidéo et téléchargement sécurisé des formations

## Objectif
Chaque formation gagne une preuve vidéo publique (visible avant achat) et un
lien de téléchargement privé (débloqué uniquement après paiement confirmé).

## Colonnes ajoutées sur `courses`
- `video_proof_url` (text) : URL de la vidéo de démonstration (YouTube,
  Vimeo, MP4...). Publique : visible par tous les visiteurs.
- `download_url` (text) : lien de téléchargement privé. JAMAIS exposé
  publiquement : protégé par des privilèges de colonne et délivré uniquement
  via la fonction sécurisée `get_my_download_links()`.

## Sécurité
- RLS sur `courses` reste inchangée (lecture publique des formations
  publiées, écriture admin).
- La lecture de `download_url` au niveau colonne est retirée pour anon et
  authenticated : REVOKE SELECT table puis GRANT SELECT sur toutes les
  colonnes SAUF `download_url`. `video_proof_url` reste lisible publiquement.
- Les admins écrivent ces deux colonnes via les politiques existantes
  (is_admin) ; le privilège UPDATE/INSERT de table couvre les nouvelles
  colonnes.
- Nouvelle fonction `get_my_download_links()` (SECURITY DEFINER) : renvoie
  uniquement les formations que l'appelant (auth.uid(), jamais un paramètre)
  a ACHETÉES ET PAYÉES — inscription (enrollment) existante ET commande avec
  status = 'paid'. Les liens privés ne transitent donc que par ce canal,
  après vérification serveur du paiement effectif (webhook Stripe).
  Exécution réservée à `authenticated`.

## Notes
- Aucune donnée existante n'est modifiée ou supprimée.
- Les inscriptions (enrollments) créées par le webhook Stripe uniquement sur
  `checkout.session.completed` restent la source de vérité du paiement.
*/

ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS video_proof_url text;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS download_url text;

-- Colonne 1 : retirer la lecture de download_url au niveau table/colonnes
REVOKE SELECT ON public.courses FROM anon;
REVOKE SELECT ON public.courses FROM authenticated;

GRANT SELECT (
  id, title, slug, subtitle, description, category_id, instructor_id,
  level, language, duration_hours, price, old_price, image_url, status,
  is_featured, is_new, position, seo_title, meta_description,
  primary_keyword, secondary_keywords, canonical_url, og_title,
  og_description, og_image, image_alt, video_proof_url, created_at, updated_at
) ON public.courses TO anon;

GRANT SELECT (
  id, title, slug, subtitle, description, category_id, instructor_id,
  level, language, duration_hours, price, old_price, image_url, status,
  is_featured, is_new, position, seo_title, meta_description,
  primary_keyword, secondary_keywords, canonical_url, og_title,
  og_description, og_image, image_alt, video_proof_url, created_at, updated_at
) ON public.courses TO authenticated;

-- Fonction sécurisée : liens de téléchargement des formations payées
CREATE OR REPLACE FUNCTION public.get_my_download_links()
RETURNS TABLE (
  course_id uuid,
  title text,
  slug text,
  image_url text,
  video_proof_url text,
  download_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT
    c.id,
    c.title,
    c.slug,
    c.image_url,
    c.video_proof_url,
    c.download_url
  FROM public.courses c
  JOIN public.enrollments e
    ON e.course_id = c.id
   AND e.user_id = auth.uid()
  WHERE c.download_url IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.order_items oi
      JOIN public.orders o ON o.id = oi.order_id
      WHERE oi.course_id = c.id
        AND o.user_id = auth.uid()
        AND o.status = 'paid'
    );
$$;

REVOKE EXECUTE ON FUNCTION public.get_my_download_links() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_download_links() TO authenticated;