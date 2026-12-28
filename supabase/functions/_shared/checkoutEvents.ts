// Additional Stripe events, isolated so the existing completion/dispute handlers stay unchanged.
// deno-lint-ignore no-explicit-any
export async function handleCheckoutExpired(admin: any, session: { id: string; metadata?: Record<string, string> | null }) {
  const id = session.metadata?.reservation_id;
  if (!id) return;
  const { data, error } = await admin.from("reservations").select("payment_status").eq("id", id).maybeSingle();
  if (error) throw error;
  // Checkout never locks the proposal: it stays pending until checkout.session.completed.
  // Do not downgrade a payment recorded by a newer checkout session.
  console.log(`checkout.session.expired ${session.id}: reservation=${id} status=${data?.payment_status ?? "missing"}; retry available while unpaid`);
}

export async function handleChargeRefunded(admin: any, charge: {
  id: string;
  payment_intent: string | { id: string } | null;
  refunded?: boolean;
  amount?: number;
  amount_refunded?: number;
}) {
  console.log(`charge.refunded ${charge.id}: refunded=${charge.amount_refunded ?? 0}`);
  // Stripe emits charge.refunded for partial refunds too; those must not cancel the whole sale.
  if (!charge.refunded && !(Number(charge.amount) > 0 && Number(charge.amount_refunded) >= Number(charge.amount))) return;
  const pi = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
  if (!pi) return;
  const { data: reservation, error } = await admin.from("reservations")
    .select("id, buyr_id, findr_id, proposal_id, payment_status, status")
    .eq("stripe_payment_intent_id", pi).maybeSingle();
  if (error) throw error;
  if (!reservation || ["annule", "rembourse"].includes(reservation.payment_status) || ["annule", "cancelled"].includes(reservation.status)) return;
  const { data: cancelled, error: updateError } = await admin.from("reservations")
    .update({ status: "annule", payment_status: "annule", tracking_status: "Annulé" })
    .eq("id", reservation.id)
    .or("payment_status.is.null,payment_status.not.in.(annule,rembourse)")
    .not("status", "in", "(annule,cancelled)")
    .select("id").maybeSingle();
  if (updateError) throw updateError;
  if (!cancelled) return;
  if (reservation.proposal_id) {
    const { error: proposalError } = await admin.from("proposals")
      .update({ status: "cancelled" }).eq("id", reservation.proposal_id);
    if (proposalError) throw proposalError;
  }
  const { error: notifyError } = await admin.from("notifications").insert(
    [reservation.buyr_id, reservation.findr_id].filter(Boolean).map(user_id => ({
      user_id, type: "payment_refunded", title: "Vente annulée après remboursement",
      message: "Stripe a confirmé le remboursement intégral de cet achat. La vente est annulée.",
      link: `/transaction/${reservation.id}`,
    })),
  );
  if (notifyError) throw notifyError;
}
