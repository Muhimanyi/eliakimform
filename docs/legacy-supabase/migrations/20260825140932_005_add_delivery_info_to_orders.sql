/*
# Add delivery contact info to orders

## Context
The platform delivers courses externally via Telegram or email after purchase.
Before checkout, the customer must provide a delivery contact (Telegram handle
or email) so the admin can send them their course access.

## Changes
1. Add `delivery_method` column to `orders` — 'telegram' or 'email'.
2. Add `delivery_contact` column to `orders` — the Telegram handle or email address.
3. Add `delivery_status` column to `orders` — tracks fulfilment:
   'pending' (not yet sent), 'sent' (admin delivered), 'failed' (could not deliver).
   Defaults to 'pending'.
4. Add `profiles` RLS UPDATE on orders: users can only update their own orders,
   but since delivery_status is managed by the admin via the admin UI, we keep
   the existing order policies unchanged (users already have SELECT/INSERT on
   their own orders; UPDATE/DELETE are admin-only via is_admin()).

## Security
- No new policies needed. The existing `orders_select_own` / `orders_insert_own`
  policies already scope by `auth.uid() = user_id`.
- `delivery_method` and `delivery_contact` are user-supplied at insert time,
  which is fine — they are the customer's own contact info, not a privilege field.
- `delivery_status` is set by default to 'pending' and only changed by the admin
  through the admin UI (protected by `is_admin()` policies on orders UPDATE).
*/

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_method text DEFAULT NULL;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_contact text DEFAULT NULL;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_status text NOT NULL DEFAULT 'pending';

-- Add a check constraint for delivery_status values
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_delivery_status_check'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_delivery_status_check
      CHECK (delivery_status IN ('pending', 'sent', 'failed'));
  END IF;
END $$;

-- Add a check constraint for delivery_method values (nullable — set at checkout)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_delivery_method_check'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_delivery_method_check
      CHECK (delivery_method IS NULL OR delivery_method IN ('telegram', 'email'));
  END IF;
END $$;
