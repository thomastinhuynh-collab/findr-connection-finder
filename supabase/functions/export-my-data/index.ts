// Export des données de la personne connectée (droit d'accès, RGPD).
// Le jeton est vérifié avec getUser ; la lecture se fait avec la clé de service, colonnes par colonnes,
// sans jamais renvoyer un identifiant Stripe ni l'adresse de l'autre partie.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { EXPORT_COLUMNS, exportNotificationLink, exportRateLimitError, exportRetryAfterHours } from "../_shared/accountData.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);

  const url = Deno.env.get("SUPABASE_URL")!;
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user) return json({ error: "unauthorized" }, 401);
  const userId = userData.user.id;

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // Une seule exportation par 24 h : la demande est réservée avant la lecture.
  const { data: last, error: lastErr } = await admin
    .from("data_export_requests")
    .select("requested_at")
    .eq("user_id", userId)
    .order("requested_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lastErr) return json({ error: "export_unavailable" }, 503);
  if (exportRateLimitError(last?.requested_at ?? null)) {
    return json({ error: "export_rate_limited", retry_after_hours: exportRetryAfterHours(last?.requested_at ?? null) }, 429);
  }

  const { data: reservation, error: insertErr } = await admin
    .from("data_export_requests")
    .insert({ user_id: userId })
    .select("requested_at")
    .single();
  if (insertErr) return json({ error: "export_unavailable" }, 503);

  try {
    const [profile, searches, proposals, messages, evaluations, reservations, favorites, keywordAlerts, notifications] =
      await Promise.all([
        admin.from("profiles").select(EXPORT_COLUMNS.profile.join(",")).eq("user_id", userId).maybeSingle(),
        admin.from("searches").select(EXPORT_COLUMNS.searches.join(",")).eq("user_id", userId).order("created_at"),
        admin.from("proposals").select(EXPORT_COLUMNS.proposals.join(",")).eq("findr_id", userId).order("created_at"),
        admin.from("messages").select(EXPORT_COLUMNS.messages.join(","))
          .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`).order("created_at"),
        admin.from("evaluations").select(EXPORT_COLUMNS.evaluations.join(","))
          .or(`from_user_id.eq.${userId},to_user_id.eq.${userId}`).order("created_at"),
        admin.from("reservations").select(EXPORT_COLUMNS.reservations.join(","))
          .or(`buyr_id.eq.${userId},findr_id.eq.${userId}`).order("created_at"),
        admin.from("favorites").select(EXPORT_COLUMNS.favorites.join(",")).eq("user_id", userId).order("created_at"),
        admin.from("keyword_alerts").select(EXPORT_COLUMNS.keyword_alerts.join(",")).eq("user_id", userId).order("created_at"),
        admin.from("notifications").select(EXPORT_COLUMNS.notifications.join(",")).eq("user_id", userId).order("created_at"),
      ]);

    const firstError = [profile, searches, proposals, messages, evaluations, reservations, favorites, keywordAlerts, notifications]
      .find((r) => r.error);
    if (firstError) throw new Error(firstError.error!.message);

    return json({
      exported_at: new Date().toISOString(),
      profile: profile.data ?? null,
      searches: searches.data ?? [],
      proposals: proposals.data ?? [],
      messages: messages.data ?? [],
      evaluations: evaluations.data ?? [],
      reservations: reservations.data ?? [],
      favorites: favorites.data ?? [],
      keyword_alerts: keywordAlerts.data ?? [],
      // Les liens de notification sont rendus sans l'identifiant de l'autre membre de la conversation.
      notifications: (notifications.data ?? []).map((n) => ({ ...n, link: exportNotificationLink(n.link) })),
    });
  } catch (e) {
    // Une exportation qui échoue ne doit pas consommer le droit de la personne pour 24 h.
    await admin.from("data_export_requests").delete()
      .eq("user_id", userId)
      .eq("requested_at", reservation.requested_at);
    console.error("[export-my-data]", e instanceof Error ? e.message : e);
    return json({ error: "export_failed" }, 500);
  }
});
