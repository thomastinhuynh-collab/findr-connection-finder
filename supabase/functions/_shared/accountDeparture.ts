import {
  DEPARTURE_PROPOSAL_STATUSES,
  DEPARTURE_SEARCH_STATUS,
  PENDING_PAYMENT_STATUS,
  isUnpaidReservation,
} from "./accountData.ts";

/** Lit toutes les pages, sans supposer que le plafond du service vaut 1 000 lignes. */
export async function departureRows(query: () => any): Promise<any[]> {
  const rows: any[] = [];
  for (;;) {
    const { data, error } = await query().order("id").range(rows.length, rows.length + 999);
    if (error) throw error;
    if (!data?.length) return rows;
    rows.push(...data);
  }
}

/** Nettoyage avant l'effacement du compte ; aucun appel Stripe, aucune vente payée modifiée. */
export async function closeAccountListings(admin: any, userId: string, searchIds: string[], keptSearchIds: string[]) {
  const proposals = await departureRows(() => admin.from("proposals")
    .select("id, search_id, findr_id, status")
    .eq("findr_id", userId).in("status", [...DEPARTURE_PROPOSAL_STATUSES]));
  // Les propositions reçues pour les recherches du buyr qui part doivent également être closes.
  for (let i = 0; i < searchIds.length; i += 100) {
    proposals.push(...await departureRows(() => admin.from("proposals")
      .select("id, search_id, findr_id, status").in("search_id", searchIds.slice(i, i + 100))
      .neq("findr_id", userId).in("status", [...DEPARTURE_PROPOSAL_STATUSES])));
  }

  for (const p of proposals) {
    const linked = await departureRows(() => admin.from("reservations")
      .select("id, payment_status").eq("proposal_id", p.id));
    if (linked.some((r) => !isUnpaidReservation(r.payment_status))) continue;

    // La condition est réévaluée par la base, même si le paiement change après la lecture.
    const { data: cancelled, error: reservationError } = await admin.from("reservations")
      .update({ status: "cancelled" }).eq("proposal_id", p.id)
      .or(`payment_status.is.null,payment_status.eq.,payment_status.eq.${PENDING_PAYMENT_STATUS}`)
      .select("id");
    if (reservationError) throw reservationError;
    if (linked.some((r) => !(cancelled ?? []).some((c: any) => c.id === r.id))) continue;

    const { data: changed, error } = await admin.from("proposals")
      .update({ status: "cancelled" }).eq("id", p.id)
      .in("status", [...DEPARTURE_PROPOSAL_STATUSES]).select("id").maybeSingle();
    if (error) throw error;
    if (!changed) continue;

    const { data: search, error: searchError } = await admin.from("searches")
      .select("user_id").eq("id", p.search_id).maybeSingle();
    if (searchError || !search) throw searchError ?? new Error("search_not_found");
    const recipient = p.findr_id === userId ? search.user_id : p.findr_id;
    if (recipient === userId) continue;
    const { error: notificationError } = await admin.from("notifications").insert({
      user_id: recipient,
      type: "account_departure_proposal_cancelled",
      title: "Proposition annulée",
      message: "La personne a quitté findr, la proposition est annulée.",
      link: searchIds.includes(p.search_id) && !keptSearchIds.includes(p.search_id)
        ? "/mon-espace" : `/recherche/${p.search_id}`,
    });
    if (notificationError) throw notificationError;
  }

  for (let i = 0; i < keptSearchIds.length; i += 100) {
    const { error } = await admin.from("searches").update({ status: DEPARTURE_SEARCH_STATUS })
      .eq("user_id", userId).eq("status", "active").in("id", keptSearchIds.slice(i, i + 100));
    if (error) throw error;
  }
}