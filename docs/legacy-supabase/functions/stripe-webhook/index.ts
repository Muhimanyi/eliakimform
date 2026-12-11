import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import Stripe from "npm:stripe@16.12.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY");
    const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");

    if (!stripeSecretKey || !webhookSecret) {
      return new Response(
        JSON.stringify({ error: "Stripe n'est pas configuré" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const stripe = new Stripe(stripeSecretKey, {
      apiVersion: "2024-12-18.acacia",
      httpClient: Stripe.createFetchHttpClient(),
    });

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify the webhook signature
    const signature = req.headers.get("stripe-signature");
    if (!signature) {
      return new Response(
        JSON.stringify({ error: "Signature manquante" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const rawBody = await req.text();
    let event: Stripe.Event;

    try {
      event = await stripe.webhooks.constructEventAsync(
        rawBody,
        signature,
        webhookSecret
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erreur de signature";
      return new Response(
        JSON.stringify({ error: `Signature invalide: ${message}` }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle the checkout.session.completed event
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;

      // Idempotency: check if this order was already processed
      const { data: existingOrder } = await supabase
        .from("orders")
        .select("id, status, stripe_payment_intent_id")
        .eq("stripe_checkout_session_id", session.id)
        .maybeSingle();

      if (!existingOrder) {
        // Order not found — might be from a different system, ignore
        return new Response(
          JSON.stringify({ received: true, message: "Commande non trouvée" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Idempotency guard: if already paid, don't process again
      if (existingOrder.status === "paid" && existingOrder.stripe_payment_intent_id) {
        return new Response(
          JSON.stringify({ received: true, message: "Déjà traité" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const orderId = session.client_reference_id || existingOrder.id;
      const userId = session.metadata?.user_id || null;

      // Mark the order as paid and record the payment intent
      const { error: updateError } = await supabase
        .from("orders")
        .update({
          status: "paid",
          stripe_payment_intent_id: session.payment_intent as string,
        })
        .eq("id", orderId);

      if (updateError) {
        throw new Error(`Erreur mise à jour commande: ${updateError.message}`);
      }

      // Record the payment
      await supabase.from("payments").insert({
        order_id: orderId,
        provider: "stripe",
        amount: Number(session.amount_total) / 100,
        status: "succeeded",
        transaction_id: session.payment_intent as string,
      });

      // Only create enrollments for authenticated users (not guests)
      if (userId) {
        // Fetch order items to create enrollments
        const { data: orderItems, error: itemsError } = await supabase
          .from("order_items")
          .select("course_id")
          .eq("order_id", orderId);

        if (itemsError) {
          throw new Error(`Erreur récupération lignes: ${itemsError.message}`);
        }

        // Create enrollments for each purchased course
        if (orderItems && orderItems.length > 0) {
          const enrollments = orderItems
            .filter((item) => item.course_id)
            .map((item) => ({
              user_id: userId,
              course_id: item.course_id,
            }));

          if (enrollments.length > 0) {
            const { error: enrError } = await supabase
              .from("enrollments")
              .upsert(enrollments, { onConflict: "user_id,course_id" });

            if (enrError) {
              throw new Error(`Erreur inscription: ${enrError.message}`);
            }
          }
        }
      }
    }

    // Handle payment failed events
    if (event.type === "checkout.session.async_payment_failed") {
      const session = event.data.object as Stripe.Checkout.Session;
      await supabase
        .from("orders")
        .update({ status: "cancelled" })
        .eq("stripe_checkout_session_id", session.id);
    }

    return new Response(
      JSON.stringify({ received: true }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur inconnue";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
