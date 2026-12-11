/*
# Add Stripe tracking columns to orders

## Context
Stripe is used purely as a payment processor — no Stripe products or prices are created.
The server creates a Checkout Session dynamically with the amount from our database.
After payment, a Stripe webhook confirms the order. We need columns to track the
Stripe session and prevent duplicate webhook processing.

## Changes
1. Add `stripe_checkout_session_id` (text, nullable) — the Stripe Checkout Session ID
   created when the user initiates payment. Used to match the webhook event to the order.
2. Add `stripe_payment_intent_id` (text, nullable) — the Stripe Payment Intent ID,
   recorded when the webhook confirms payment.

## Security
- No new policies needed. Existing order policies already scope by auth.uid().
- These columns are set by edge functions using the service role key (bypasses RLS),
  not by the frontend client.
*/

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS stripe_checkout_session_id text;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS stripe_payment_intent_id text;

-- Index for fast webhook lookups by session ID
CREATE INDEX IF NOT EXISTS idx_orders_stripe_session ON public.orders(stripe_checkout_session_id)
  WHERE stripe_checkout_session_id IS NOT NULL;
