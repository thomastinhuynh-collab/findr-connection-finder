import { useInfiniteQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { REVIEW_PAGE_SIZE, isPublishedReview, publicationDeadline, type ReviewRole } from "@/lib/reviewDisplay";

export interface ReviewPerson {
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
}

export interface Review {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  from_user_id: string;
  to_user_id: string;
  reservation_id: string | null;
  recipient_role: string | null;
  criteria: unknown;
  facts: unknown;
  item_title: string | null;
  is_automatic: boolean;
  reply_text: string | null;
  replied_at: string | null;
  published_at: string | null;
  /** Auteur pour un avis reçu, destinataire pour un avis donné. */
  person: ReviewPerson | null;
  /** Avis donné encore masqué : date prévue de publication. */
  pendingUntil: Date | null;
}

const FIELDS =
  "id, rating, comment, created_at, from_user_id, to_user_id, reservation_id, recipient_role, criteria, facts, item_title, is_automatic, reply_text, replied_at, published_at";

interface Options {
  userId: string;
  direction: "received" | "given";
  role: ReviewRole | "all";
  enabled: boolean;
}

/** Avis d'une personne, par pages de 20 ; les règles d'accès de la base filtrent déjà ce qui est lisible. */
export function useReviews({ userId, direction, role, enabled }: Options) {
  return useInfiniteQuery({
    queryKey: ["reviews", direction, userId, role],
    enabled,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      let query = supabase
        .from("evaluations")
        .select(FIELDS, { count: "exact" })
        .eq(direction === "received" ? "to_user_id" : "from_user_id", userId);
      // « Reçus » ne montre jamais un avis encore masqué, même celui que j'ai moi-même écrit.
      if (direction === "received") query = query.or("published_at.not.is.null,reservation_id.is.null");
      if (role !== "all") query = query.eq("recipient_role", role);
      const { data, error, count } = await query
        .order("created_at", { ascending: false })
        .order("id")
        .range(pageParam, pageParam + REVIEW_PAGE_SIZE - 1);
      if (error) throw error;
      const rows = data ?? [];

      const otherId = (r: (typeof rows)[number]) => (direction === "received" ? r.from_user_id : r.to_user_id);
      const people = new Map<string, ReviewPerson>();
      if (rows.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from("profiles")
          .select("user_id, full_name, avatar_url")
          .in("user_id", [...new Set(rows.map(otherId))]);
        if (profilesError) throw profilesError;
        for (const p of profiles ?? []) people.set(p.user_id, p);
      }

      const opened = new Map<string, string>();
      const pendingSales = rows.filter((r) => !isPublishedReview(r)).map((r) => r.reservation_id as string);
      if (pendingSales.length > 0) {
        const { data: sales, error: salesError } = await supabase
          .from("reservations")
          .select("id, reviews_opened_at")
          .in("id", pendingSales);
        if (salesError) throw salesError;
        for (const s of sales ?? []) if (s.reviews_opened_at) opened.set(s.id, s.reviews_opened_at);
      }

      const reviews: Review[] = rows.map((r) => {
        const openedAt = r.reservation_id ? opened.get(r.reservation_id) : undefined;
        return { ...r, person: people.get(otherId(r)) ?? null, pendingUntil: openedAt ? publicationDeadline(openedAt) : null };
      });
      return { reviews, total: count ?? 0 };
    },
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, page) => n + page.reviews.length, 0);
      return last.reviews.length > 0 && loaded < last.total ? loaded : undefined;
    },
  });
}
