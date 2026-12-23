// Point d'entrée centralisé pour les emails transactionnels findr.
// Appelable :
//  - depuis le front (JWT utilisateur) : l'utilisateur ne peut déclencher que
//    des emails vers un destinataire légitime (lui-même ou l'autre partie).
//  - depuis les autres Edge Functions (clé service_role).
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { sendEmailToUser } from "../_shared/brevo.ts";
import type { EmailType } from "../_shared/emails.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const TYPES = [
  "welcome",
  "new_proposal",
  "proposal_accepted",
  "shipped",
  "delivered",
  "funds_released",
  "auto_release",
  "refund",
  "dispute_opened",
  "dispute_received",
  "dispute_resolved_buyr",
  "dispute_resolved_findr",
  "reservation_reminder",
  "review_invite",
  "review_reminder",
] as const;

// Envoyés uniquement par le serveur (ouverture des avis, relance à 48 h), jamais à la demande d'un utilisateur.
const SERVER_ONLY_TYPES: readonly string[] = ["review_invite", "review_reminder"];

const BodySchema = z.object({
  type: z.enum(TYPES),
  userId: z.string().uuid(),
  data: z.record(z.unknown()).optional(),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(supabaseUrl, serviceKey);

    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    const internal = token === serviceKey;

    const { data: userData } = internal ? { data: null } : await admin.auth.getUser(token);
    const caller = userData?.user ?? null;

    const parsed = BodySchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: "Paramètres invalides" }, 400);
    const { type, userId, data } = parsed.data;

    if (!internal && !caller) return json({ error: "Non authentifié" }, 401);
    if (!internal && SERVER_ONLY_TYPES.includes(type)) return json({ error: "Interdit" }, 403);

    if (type === "welcome") {
      // Bienvenue : uniquement pour soi-même, après confirmation de l'email, une seule fois.
      if (!internal && caller?.id !== userId) return json({ error: "Interdit" }, 403);
      const { data: target } = await admin.auth.admin.getUserById(userId);
      if (!target?.user?.email_confirmed_at) return json({ sent: false });
      const { error: claimErr } = await admin
        .from("welcome_emails_sent")
        .insert({ user_id: userId });
      if (claimErr) return json({ sent: false }); // déjà envoyé
    }



    // Les liens de transaction doivent désigner une réservation réelle des deux parties.
    if (!["welcome", "new_proposal", "reservation_reminder"].includes(type)) {
      const reservationId = z.string().uuid().safeParse(data?.reservationId);
      if (!reservationId.success) return json({ error: "Réservation requise" }, 400);
      const { data: reservation } = await admin.from("reservations")
        .select("buyr_id, findr_id")
        .eq("id", reservationId.data).maybeSingle();
      if (!reservation || ![reservation.buyr_id, reservation.findr_id].includes(userId)
        || (!internal && (!caller || ![reservation.buyr_id, reservation.findr_id].includes(caller.id)))) {
        return json({ error: "Interdit" }, 403);
      }
    }

    // L'envoi ne doit jamais faire échouer l'appelant : on répond toujours 200.
    const sent = await sendEmailToUser(admin, userId, type as EmailType, data ?? {});
    return json({ sent });
  } catch (err) {
    console.error("send-transactional-email error:", err);
    return json({ sent: false }, 200);
  }
});
