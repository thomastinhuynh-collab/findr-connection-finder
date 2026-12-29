// Regroupement quotidien des alertes findr : une seule email par membre et par jour,
// listant les nouvelles recherches correspondantes.
// Éteint tant que app_settings.alert_digest_enabled n'est pas à true (réglage tenu par Thomas).

import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { isAuthorizedCron } from "../_shared/cronAuth.ts";
import { sendEmailTo } from "../_shared/brevo.ts";
import {
  alertDigestDay,
  alertDigestKey,
  alertDigestMatches,
  alertDigestRows,
  parseAlertDigestEnabled,
} from "../_shared/alertDigest.ts";
import type { AlertTarget, SearchCandidate } from "../_shared/alertMatching.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

const schema = z.object({ dryRun: z.boolean().default(true) }).strict();

const PAGE = 200;
const WINDOW_HOURS = 24;

/** Lit toutes les pages d'une requête triée ; une lecture partielle ferait perdre des recherches. */
async function readAll<T>(
  fetch: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await fetch(from, from + PAGE - 1);
    if (error) throw error;
    const rows = data ?? [];
    all.push(...rows);
    if (rows.length < PAGE) break;
  }
  return all;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  // Managed callbacks and the existing cron_secret are both server-only credentials.
  const managedError = authenticateCronRequest(req);
  if (managedError && !await isAuthorizedCron(req)) return json({ error: "Unauthorized" }, 401);

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Invalid parameters" }, 400);
  const { dryRun } = parsed.data;

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) return json({ error: "Server configuration error" }, 500);
    const admin = createClient(url, key);

    // Le réglage est relu à chaque exécution ; seul Thomas le passe à true.
    // Une lecture impossible (colonne pas encore créée, base indisponible) vaut « éteint » : rien n'est envoyé.
    const { data: settings, error: settingsError } = await admin
      .from("app_settings")
      .select("alert_digest_enabled")
      .eq("id", true)
      .maybeSingle();
    if (settingsError) console.error("[alert-digest] réglage illisible, envoi ignoré");
    if (settingsError || !parseAlertDigestEnabled(settings?.alert_digest_enabled)) {
      return json({ disabled: true, dryRun, sent: 0 });
    }

    const now = new Date();
    const since = new Date(now.getTime() - WINDOW_HOURS * 60 * 60 * 1000).toISOString();
    const day = alertDigestDay(now);

    const searches = await readAll<SearchCandidate>((from, to) =>
      admin
        .from("searches")
        .select("id, title, description, category, subcategory, user_id")
        .eq("status", "active")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .range(from, to),
    );

    type AlertRow = AlertTarget & { user_id: string };
    const alerts = await readAll<AlertRow>((from, to) =>
      admin
        .from("keyword_alerts")
        .select("user_id, keyword, category, subcategory")
        .order("user_id")
        .range(from, to),
    );

    const alertsByUser = new Map<string, AlertTarget[]>();
    for (const alert of alerts) {
      const list = alertsByUser.get(alert.user_id) ?? [];
      list.push({ keyword: alert.keyword, category: alert.category, subcategory: alert.subcategory });
      alertsByUser.set(alert.user_id, list);
    }

    let sent = 0;
    let eligible = 0;
    for (const [userId, userAlerts] of alertsByUser) {
      const matches = alertDigestMatches(userAlerts, searches, userId);
      if (!matches.length) continue;
      eligible++;
      if (dryRun) continue;

      const { data: userData, error: userError } = await admin.auth.admin.getUserById(userId);
      if (userError) throw userError;
      const email = userData?.user?.email;
      if (!email) continue;

      const { data: profile } = await admin
        .from("profiles")
        .select("full_name")
        .eq("user_id", userId)
        .maybeSingle();

      const { rows, otherCount } = alertDigestRows(matches);
      // Une relance du même jour pour le même membre renvoie la même clé : Brevo ne renvoie pas deux fois.
      const idempotencyKey = await alertDigestKey(userId, day);
      const ok = await sendEmailTo(
        email,
        "alert_digest",
        {
          firstName: profile?.full_name?.trim().split(/\s+/)[0] ?? "",
          locale: String(
            userData.user.user_metadata?.language ?? userData.user.user_metadata?.locale ?? "fr",
          ).startsWith("en") ? "en" : "fr",
          count: matches.length,
          searches: rows,
          otherCount,
        },
        undefined,
        undefined,
        idempotencyKey,
      );
      if (ok) sent++;
    }

    // Jamais d'identité de destinataire ni de contenu de recherche dans la réponse.
    return json({ dryRun, sent, eligible });
  } catch {
    console.error("[alert-digest] processing failed; nothing is acknowledged, the next run retries");
    return json({ error: "Processing failed" }, 500);
  }
});
