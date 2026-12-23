// Tâche horaire des avis : relance à 48 h, avis automatiques et publication à 72 h.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { isAuthorizedCron } from "../_shared/cronAuth.ts";
import { runReviewDeadlines } from "../_shared/reviews.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (!(await isAuthorizedCron(req))) return json({ error: "Unauthorized" }, 401);
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    return json(await runReviewDeadlines(admin));
  } catch (err) {
    console.error("review-deadlines error:", (err as Error).message);
    return json({ error: "Erreur serveur" }, 500);
  }
});
