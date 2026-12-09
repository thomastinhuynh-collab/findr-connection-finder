import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Ajoute à chaque proposition sa recherche et le prénom de son auteur. */
export const enrichProposals = async (rows: any[]) => {
  const searchIds = [...new Set(rows.map((p) => p.search_id))];
  const { data: searchRows } = searchIds.length
    ? await supabase.from("searches").select("id, title, description, source_lang, user_id, category").in("id", searchIds)
    : { data: [] as any[] };
  const ownerIds = [...new Set((searchRows || []).map((r: any) => r.user_id))];
  const { data: ownerRows } = ownerIds.length
    ? await supabase.from("profiles").select("user_id, full_name").in("user_id", ownerIds)
    : { data: [] as any[] };
  const ownerName = new Map((ownerRows || []).map((o: any) => [o.user_id, o.full_name]));
  const searchById = new Map((searchRows || []).map((r: any) => [r.id, { ...r, owner_name: ownerName.get(r.user_id) || null }]));
  return rows.map((p) => ({ ...p, search: searchById.get(p.search_id) || null }));
};

/** Propositions du findr avec l'état de leur vente : base de « Argent en attente » et « Ventes finalisées ». */
export function useFindrSales(userId: string | undefined) {
  const [sales, setSales] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const reload = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(false);
    const { data, error: propError } = await supabase
      .from("proposals")
      .select("id, title, description, proposed_price, image_urls, status, created_at, search_id, source_lang")
      .eq("findr_id", userId)
      .order("created_at", { ascending: false })
      .limit(500);
    if (propError) { setError(true); setLoading(false); return; }
    const rows = data || [];
    const withSearch = await enrichProposals(rows);
    const ids = rows.map((r) => r.id);
    const { data: resRows } = ids.length
      ? await supabase.from("reservations")
          .select("id, proposal_id, payment_status, delivery_type, label_provided_at, label_deadline_at, shipped_at, delivered_at, tracking_review_notified_at, dispute_open, object_price, findr_fee, updated_at")
          .eq("findr_id", userId).in("proposal_id", ids).order("updated_at", { ascending: false })
      : { data: [] as any[] };
    const resByProposal = new Map<string, any>();
    for (const r of resRows || []) {
      const prev = resByProposal.get(r.proposal_id);
      if (!prev || (prev.payment_status === "annule" && r.payment_status !== "annule")) resByProposal.set(r.proposal_id, r);
    }
    setSales(withSearch.map((p: any) => {
      const r = resByProposal.get(p.id);
      return {
        ...p, proposalStatus: p.status, image_url: p.image_urls?.[0] ?? null, category: p.search?.category ?? null,
        buyr_first_name: p.search?.owner_name ? String(p.search.owner_name).trim().split(/\s+/)[0] : null,
        reservation_id: r?.id ?? null, payment_status: r?.payment_status ?? null, delivery_type: r?.delivery_type ?? null,
        label_provided_at: r?.label_provided_at ?? null, label_deadline_at: r?.label_deadline_at ?? null,
        shipped_at: r?.shipped_at ?? null, delivered_at: r?.delivered_at ?? null,
        tracking_review_notified_at: r?.tracking_review_notified_at ?? null, dispute_open: r?.dispute_open ?? false,
        object_price: r?.object_price ?? null, findr_fee: r?.findr_fee ?? null, reservation_updated_at: r?.updated_at ?? null,
      };
    }));
    setLoading(false);
  }, [userId]);
  useEffect(() => { reload(); }, [reload]);
  return { sales, loading, error, reload };
}
