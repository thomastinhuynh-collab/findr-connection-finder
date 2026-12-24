import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { MyReview, ReviewableSale, SaleDates } from "@/lib/reviews";

/**
 * Mon avis pour une vente. `myReview` vaut `undefined` tant qu'il n'est pas lu (ou en cas d'échec),
 * `null` quand je n'ai pas encore donné d'avis. `reload` renvoie la valeur relue.
 */
export function useMyReview(reservationId: string | undefined, userId: string | undefined) {
  const [state, setState] = useState<{ key: string; review: MyReview | null } | null>(null);
  const key = reservationId && userId ? `${reservationId}:${userId}` : "";

  const reload = useCallback(async (): Promise<MyReview | null | undefined> => {
    if (!reservationId || !userId) return undefined;
    const { data, error } = await supabase
      .from("evaluations")
      .select("id, rating, criteria, low_reason, comment, published_at")
      .eq("reservation_id", reservationId)
      .eq("from_user_id", userId)
      .maybeSingle();
    if (error) return undefined;
    const review = (data as MyReview | null) ?? null;
    setState({ key: `${reservationId}:${userId}`, review });
    return review;
  }, [reservationId, userId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { myReview: state && state.key === key ? state.review : undefined, reload };
}

export type ReviewSale = ReviewableSale & SaleDates & { id: string };

/** Fenêtre d'avis et faits d'une vente, avec mon avis ; `version` relance la lecture (statut de la vente). */
export function useSaleReview(reservationId: string | undefined, userId: string | undefined, version?: unknown) {
  const [sale, setSale] = useState<ReviewSale | null>(null);
  const { myReview, reload } = useMyReview(reservationId, userId);

  useEffect(() => {
    if (!reservationId) return;
    let alive = true;
    supabase
      .from("reservations")
      .select("id, reviews_opened_at, dispute_status, dispute_open, accepted_at, label_provided_at, shipped_at, delivered_at")
      .eq("id", reservationId)
      .maybeSingle()
      .then(({ data }) => {
        if (alive) setSale((data as ReviewSale | null) ?? null);
      });
    return () => { alive = false; };
  }, [reservationId, version]);

  return { sale: sale && sale.id === reservationId ? sale : null, myReview, reload };
}
