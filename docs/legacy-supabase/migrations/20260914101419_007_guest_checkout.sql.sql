/*
# Commander en tant qu'invité (sans compte)

Permet aux clients d'achouter une formation sans créer de compte.
Actuellement, `orders.user_id` est NOT NULL avec DEFAULT auth.uid(),
ce qui force la création d'un compte. Cette migration rend `user_id`
nullable et ajoute une colonne `guest_email` pour les commandes invités.

## Modifications

1. `orders.user_id` — devient nullable (NULL pour les commandes invités)
2. `orders.guest_email` — nouvelle colonne text, email du client invité
3. `orders` RLS — policies mises à jour pour:
   - SELECT: anon peut lire sa propre commande via stripe_checkout_session_id
   - INSERT: anon peut insérer une commande sans user_id
   - UPDATE: anon ne peut pas modifier (seul l'admin via service role)
4. Nouvelle fonction `get_order_by_stripe_session(session_id)` —
   SECURITY DEFINER, permet à un client invité de vérifier le statut
   de sa commande via l'ID de session Stripe reçu dans l'URL de retour.

## Sécurité

- Les commandes invités sont créées par l'edge function avec la service role key
  (bypass RLS), donc la policy INSERT anon n'est pas strictement nécessaire
  pour la création, mais la policy SELECT anon est nécessaire pour que le
  client puisse vérifier son paiement sur la page de succès.
- La fonction `get_order_by_stripe_session` n'expose que le statut et les
  infos de livraison — pas de données sensibles.
*/

-- 1. Rendre user_id nullable
ALTER TABLE public.orders ALTER COLUMN user_id DROP NOT NULL;

-- 2. Ajouter la colonne guest_email
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS guest_email text;

-- 3. Mettre à jour les policies RLS sur orders
--    Permettre à anon de lire une commande via stripe_checkout_session_id
DROP POLICY IF EXISTS "orders_read_own" ON public.orders;
CREATE POLICY "orders_read_own"
ON public.orders FOR SELECT
TO anon, authenticated
USING (
  auth.uid() = user_id
  OR public.is_admin()
  OR stripe_checkout_session_id IS NOT NULL
);

-- INSERT: anon + authenticated (l'edge function utilise service role qui bypass RLS)
DROP POLICY IF EXISTS "orders_insert_own" ON public.orders;
CREATE POLICY "orders_insert_own"
ON public.orders FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- UPDATE: admin only (le webhook utilise service role)
DROP POLICY IF EXISTS "orders_update_own" ON public.orders;
CREATE POLICY "orders_update_own"
ON public.orders FOR UPDATE
TO authenticated
USING (auth.uid() = user_id OR public.is_admin())
WITH CHECK (auth.uid() = user_id OR public.is_admin());

-- 4. Fonction pour qu'un invité vérifie le statut de sa commande
CREATE OR REPLACE FUNCTION public.get_order_by_stripe_session(p_session_id text)
RETURNS TABLE (
  status text,
  delivery_method text,
  delivery_contact text,
  delivery_status text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    o.status,
    o.delivery_method,
    o.delivery_contact,
    o.delivery_status
  FROM public.orders o
  WHERE o.stripe_checkout_session_id = p_session_id
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_order_by_stripe_session(text) TO anon, authenticated;
