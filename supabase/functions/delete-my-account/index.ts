// Suppression du compte de la personne connectée (droit à l'effacement, RGPD).
// Le jeton est vérifié avec getUser, la confirmation exige le mot « supprimer », et le compte
// Stripe Connect n'est jamais touché : la réponse signale seulement qu'il reste à clôturer.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { closeAccountListings, departureRows } from "../_shared/accountDeparture.ts";
import {
  FINISHED_PAYMENT_STATUSES,
  anonymizedProfileFields,
  deletionBlockReason,
  searchIdsToDelete,
  shouldAnonymizeProfile,
} from "../_shared/accountData.ts";

const CONFIRMATION_WORD = "supprimer";
const PHOTO_BUCKET = "search-images";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const BodySchema = z.object({ confirmation: z.string() }).strict();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);

  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "confirmation_required" }, 400);
  if (parsed.data.confirmation.trim().toLowerCase() !== CONFIRMATION_WORD) {
    return json({ error: "confirmation_required" }, 400);
  }

  const url = Deno.env.get("SUPABASE_URL")!;
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user) return json({ error: "unauthorized" }, 401);
  const userId = userData.user.id;

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  try {
  const reservations = await departureRows(() => admin
    .from("reservations")
    .select("id, search_id, payment_status, dispute_open, dispute_status, updated_at")
    .or(`buyr_id.eq.${userId},findr_id.eq.${userId}`));

  const block = deletionBlockReason(reservations ?? []);
  if (block === "sale") return json({ error: "sale_in_progress" }, 409);
  if (block === "dispute") return json({ error: "dispute_open" }, 409);
  if (block === "checkout") return json({ error: "checkout_in_progress" }, 409);

  const ownSearches = await departureRows(() => admin
    .from("searches").select("id").eq("user_id", userId));
  const searchIds = (ownSearches ?? []).map((s) => s.id as string);

  // Une recherche reste si une réservation, un avis ou un message s'y appuie encore.
  const referenced = new Set<string>();
  for (const r of reservations ?? []) if (r.search_id) referenced.add(r.search_id as string);
  for (let i = 0; i < searchIds.length; i += 100) {
    const batch = searchIds.slice(i, i + 100);
    const [reservationsOnSearches, evaluationsOnSearches, messagesOnSearches] = await Promise.all([
      departureRows(() => admin.from("reservations").select("id, search_id").in("search_id", batch)),
      departureRows(() => admin.from("evaluations").select("id, search_id").in("search_id", batch)),
      departureRows(() => admin.from("messages").select("id, search_id").in("search_id", batch)),
    ]);
    for (const row of [...reservationsOnSearches, ...evaluationsOnSearches, ...messagesOnSearches]) {
      if (row.search_id) referenced.add(row.search_id as string);
    }
  }
  const doomedSearchIds = searchIdsToDelete(searchIds, referenced);
  await closeAccountListings(admin, userId, searchIds, searchIds.filter((id) => referenced.has(id)));

  // Les recherches supprimées entraînent ce qui s'y accroche (clés étrangères), jamais l'inverse.
  if (doomedSearchIds.length > 0) {
    const reservationIds = (reservations ?? [])
      .filter((r) => r.search_id && doomedSearchIds.includes(r.search_id as string))
      .map((r) => r.id as string);
    if (reservationIds.length > 0) {
      const events = await admin.from("tracking_events").delete().in("reservation_id", reservationIds);
      if (events.error) return json({ error: "deletion_failed" }, 500);
      const res = await admin.from("reservations").delete().in("id", reservationIds);
      if (res.error) return json({ error: "deletion_failed" }, 500);
    }
    for (const table of ["proposals", "search_translations"]) {
      const del = await admin.from(table).delete().in("search_id", doomedSearchIds);
      if (del.error) return json({ error: "deletion_failed" }, 500);
    }
    const del = await admin.from("searches").delete().in("id", doomedSearchIds);
    if (del.error) return json({ error: "deletion_failed" }, 500);
  }

  for (const table of ["favorites", "keyword_alerts", "notifications"]) {
    const del = await admin.from(table).delete().eq("user_id", userId);
    if (del.error) return json({ error: "deletion_failed" }, 500);
  }
  // Le journal d'export est une simple tenue de compte : son absence ne doit jamais empêcher de partir.
  await admin.from("data_export_requests").delete().eq("user_id", userId);

  // Toutes les photos de la personne, dossiers compris.
  const photoPaths: string[] = [];
  const queue = [userId];
  while (queue.length > 0) {
    const dir = queue.shift()!;
    const { data, error } = await admin.storage.from(PHOTO_BUCKET).list(dir, { limit: 1000 });
    if (error || !data) break;
    for (const item of data) {
      const path = `${dir}/${item.name}`;
      if (item.id === null) queue.push(path);
      else photoPaths.push(path);
    }
  }
  for (let i = 0; i < photoPaths.length; i += 100) {
    const removed = await admin.storage.from(PHOTO_BUCKET).remove(photoPaths.slice(i, i + 100));
    if (removed.error) return json({ error: "deletion_failed" }, 500);
  }

  const finishedSales = (reservations ?? []).filter((r) =>
    (FINISHED_PAYMENT_STATUSES as readonly string[]).includes((r.payment_status ?? "").trim())
  ).length;
  const { count: reviewCount, error: reviewErr } = await admin
    .from("evaluations")
    .select("id", { count: "exact", head: true })
    .or(`from_user_id.eq.${userId},to_user_id.eq.${userId}`);
  if (reviewErr) return json({ error: "deletion_failed" }, 500);

  const anonymized = shouldAnonymizeProfile({ finishedSales, reviews: reviewCount ?? 0 });
  // Lu avant toute modification du profil : la référence Stripe doit survivre à l'anonymisation.
  const { data: stripeRef } = await admin.from("profiles").select("stripe_account_id").eq("user_id", userId).maybeSingle();
  const profileResult = anonymized
    ? await admin.from("profiles").update(anonymizedProfileFields()).eq("user_id", userId)
    : await admin.from("profiles").delete().eq("user_id", userId);
  if (profileResult.error) return json({ error: "deletion_failed" }, 500);

  const { error: deleteAuthErr } = await admin.auth.admin.deleteUser(userId);
  if (deleteAuthErr) return json({ error: "deletion_failed" }, 500);

  // Le compte Stripe Connect n'est jamais fermé ici : la personne doit le faire elle-même.
  return json({
    ok: true,
    anonymized_profile: anonymized,
    deleted_searches: doomedSearchIds.length,
    deleted_photos: photoPaths.length,
    stripe_account_to_close: Boolean(stripeRef?.stripe_account_id),
  });
  } catch {
    return json({ error: "deletion_failed" }, 500);
  }
});
