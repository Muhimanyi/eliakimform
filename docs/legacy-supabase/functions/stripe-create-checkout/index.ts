import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import Stripe from "npm:stripe@16.12.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface CartItemRequest {
  course_id: string;
}

interface RequestBody {
  items: CartItemRequest[];
  delivery_method: "telegram" | "email";
  delivery_contact: string;
  guest_email?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeSecretKey) {
      return new Response(
        JSON.stringify({ error: "Stripe n'est pas configuré" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const stripe = new Stripe(stripeSecretKey, {
      apiVersion: "2024-12-18.acacia",
      httpClient: Stripe.createFetchHttpClient(),
    });

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Authentication is optional — guest checkout is allowed
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "");
    let userId: string | null = null;

    if (token && token !== "undefined") {
      const { data: { user }, error: userError } = await supabase.auth.getUser(token);
      if (!userError && user) {
        userId = user.id;
      }
    }

    const body: RequestBody = await req.json();

    if (!body.items || !Array.isArray(body.items) || body.items.length === 0) {
      return new Response(
        JSON.stringify({ error: "Panier vide" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!body.delivery_method || !body.delivery_contact) {
      return new Response(
        JSON.stringify({ error: "Contact de livraison manquant" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Guest must provide an email
    if (!userId && !body.guest_email) {
      return new Response(
        JSON.stringify({ error: "Email manquant pour la commande invité" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch courses from the database — NEVER trust prices from the browser
    const courseIds = body.items.map((item) => item.course_id);
    const { data: courses, error: coursesError } = await supabase
      .from("courses")
      .select("id, title, slug, price, status")
      .in("id", courseIds);

    if (coursesError || !courses || courses.length === 0) {
      return new Response(
        JSON.stringify({ error: "Formations introuvables" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Only allow published courses
    const validCourses = courses.filter((c) => c.status === "published");
    if (validCourses.length !== courseIds.length) {
      return new Response(
        JSON.stringify({ error: "Une ou plusieurs formations ne sont pas disponibles" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify all requested courses exist
    const foundIds = new Set(validCourses.map((c) => c.id));
    const missingIds = courseIds.filter((id) => !foundIds.has(id));
    if (missingIds.length > 0) {
      return new Response(
        JSON.stringify({ error: "Formations introuvables" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Calculate total from DB prices (in cents for Stripe)
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = validCourses.map((course) => ({
      quantity: 1,
      price_data: {
        currency: "eur",
        unit_amount: Math.round(Number(course.price) * 100),
        product_data: {
          name: course.title,
          metadata: {
            course_id: course.id,
          },
        },
      },
    }));

    const totalAmount = validCourses.reduce((sum, c) => sum + Number(c.price), 0);

    // Create the order in the database with status 'pending'
    const orderInsert: Record<string, unknown> = {
      total: totalAmount,
      status: "pending",
      delivery_method: body.delivery_method,
      delivery_contact: body.delivery_contact.trim(),
      delivery_status: "pending",
    };

    if (userId) {
      orderInsert.user_id = userId;
    } else {
      orderInsert.guest_email = body.guest_email!.trim();
    }

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert(orderInsert)
      .select()
      .single();

    if (orderError || !order) {
      return new Response(
        JSON.stringify({ error: "Erreur lors de la création de la commande" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Insert order items
    const orderItems = validCourses.map((course) => ({
      order_id: order.id,
      course_id: course.id,
      course_title: course.title,
      price: Number(course.price),
    }));

    const { error: itemsError } = await supabase.from("order_items").insert(orderItems);
    if (itemsError) {
      return new Response(
        JSON.stringify({ error: "Erreur lors de la création des lignes de commande" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const siteUrl = Deno.env.get("SITE_URL") || "https://wlnujjzjmjvguxpdzxvx.supabase.co";

    // Build metadata — user_id may be null for guests
    const metadata: Record<string, string> = {
      order_id: order.id,
      delivery_method: body.delivery_method,
      delivery_contact: body.delivery_contact.trim(),
    };

    if (userId) {
      metadata.user_id = userId;
    }
    if (body.guest_email) {
      metadata.guest_email = body.guest_email.trim();
    }

    // Create Stripe Checkout Session
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: lineItems,
      success_url: `${siteUrl}/paiement/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/paiement/cancel`,
      client_reference_id: order.id,
      metadata,
    });

    // Save the Stripe session ID to the order
    await supabase
      .from("orders")
      .update({ stripe_checkout_session_id: session.id })
      .eq("id", order.id);

    return new Response(
      JSON.stringify({ url: session.url, sessionId: session.id }),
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
