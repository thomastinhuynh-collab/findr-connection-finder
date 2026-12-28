import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { shareSearchResponse } from "./page.ts";

// Public, read-only endpoint: active searches are already public under searches RLS.
Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  return shareSearchResponse(request, async (id) => {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await admin.from("searches")
      .select("id, title, description, image_url, image_urls, status")
      .eq("id", id).eq("status", "active").maybeSingle();
    if (error) throw new Error("Preview lookup failed");
    return data;
  }, corsHeaders);
});