import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AccountPageShell from "@/components/account/AccountPageShell";
import { LoadError, RowSkeletons } from "@/components/MySpaceStates";
import { ACCOUNT_CARD_STYLE } from "@/components/account/ui";
import { formatPrice } from "@/lib/fees";
import { computeSaleSteps } from "@/lib/saleSteps";
import {
  ORDER_FILTERS, ORDER_SIDES, ORDER_STATUSES, filterOrders, orderAmount, orderState, parseOrderFilter, parseOrderSide,
  type OrderFilter, type OrderSide,
} from "@/lib/orders";

const NAVY = "#070E42";
const MUTED = "#5C5648";
const COLS = "id, buyr_id, findr_id, payment_status, delivery_type, label_provided_at, shipped_at, delivered_at, tracking_review_notified_at, updated_at, proposal_id, object_price, findr_fee, total_buyr_amount, searches(title, image_url)";
const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

const fetchOrders = async (userId: string) => {
  const { data, error } = await supabase.from("reservations").select(COLS)
    .or(`buyr_id.eq.${userId},findr_id.eq.${userId}`)
    .in("payment_status", ORDER_STATUSES)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  const list = (data as any[]) || [];
  const ids = [...new Set(list.map((r) => r.proposal_id).filter(Boolean))];
  const { data: props } = ids.length
    ? await supabase.from("proposals").select("id, title, image_urls").in("id", ids)
    : { data: [] as any[] };
  const byId = new Map((props || []).map((p: any) => [p.id, p]));
  return list.map((r) => {
    const p: any = byId.get(r.proposal_id);
    return { ...r, title: p?.title || r.searches?.title || "", imageUrl: p?.image_urls?.[0] || r.searches?.image_url || null };
  });
};

/** Page /commandes : achats et ventes payés, filtrés par état, chaque ligne ouvrant la page de la vente. */
const Orders = () => {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const side = parseOrderSide(params.get("type"));
  const filter = parseOrderFilter(params.get("etat"));
  const setParam = (key: "type" | "etat", value: string) =>
    setParams((prev) => { const next = new URLSearchParams(prev); next.set(key, value); return next; }, { replace: true });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["orders", user?.id],
    queryFn: () => fetchOrders(user!.id),
    enabled: !!user,
  });
  const rows = user && data ? filterOrders(data, user.id, side, filter) : [];

  const statusText = (r: any): string => {
    const state = orderState(r.payment_status);
    if (state === "done") return t("orders.status.done", { date: new Date(r.updated_at).toLocaleDateString(i18n.language) });
    if (state === "cancelled") return t("orders.status.cancelled");
    const s = computeSaleSteps(r);
    const idx = s.current === -1 ? s.keys.length - 1 : s.current;
    const name = t(`saleSteps.${s.labelFlow ? "label" : "legacy"}.${s.keys[idx]}`);
    return t("ongoingSales.step", { n: idx + 1, total: s.keys.length, name: name.toLowerCase() });
  };

  return (
    <AccountPageShell title={t("orders.title")}>
      <div className="grid gap-6 md:grid-cols-[200px_1fr]">
        <nav aria-label={t("orders.sideNav")}>
          <ul className="flex gap-2 md:flex-col md:gap-1">
            {ORDER_SIDES.map((key: OrderSide) => {
              const active = side === key;
              return (
                <li key={key} className="flex-1 md:flex-none">
                  <button type="button" aria-current={active ? "page" : undefined} onClick={() => setParam("type", key)}
                    className={`inline-flex min-h-11 w-full items-center justify-center rounded-full px-4 text-[15px] md:justify-start md:rounded-lg ${focusRing}`}
                    style={{
                      color: NAVY, outlineColor: NAVY, fontWeight: active ? 600 : 500,
                      backgroundColor: active ? "#FFFFFF" : "transparent",
                      border: `1px solid ${active ? NAVY : "rgba(7,14,66,0.2)"}`,
                    }}>
                    {t(`orders.sides.${key}`)}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <section aria-label={t(`orders.sides.${side}`)} className="min-w-0 overflow-hidden rounded-2xl bg-white" style={ACCOUNT_CARD_STYLE}>
          <div role="group" aria-label={t("orders.filterGroup")} className="flex flex-wrap gap-2 p-4" style={{ borderBottom: "1px solid #E5E1D8" }}>
            {ORDER_FILTERS.map((key: OrderFilter) => {
              const active = filter === key;
              return (
                <button key={key} type="button" aria-pressed={active} onClick={() => setParam("etat", key)}
                  className={`inline-flex min-h-11 items-center rounded-full px-4 text-[13px] ${focusRing}`}
                  style={{
                    fontWeight: active ? 600 : 500, outlineColor: NAVY,
                    backgroundColor: active ? NAVY : "#FFFFFF", color: active ? "#FFFFFF" : NAVY,
                    border: `1px solid ${active ? NAVY : "rgba(7,14,66,0.2)"}`,
                  }}>
                  {t(`orders.filters.${key}`)}
                </button>
              );
            })}
          </div>

          {isError ? (
            <div className="p-4"><LoadError onRetry={() => refetch()} /></div>
          ) : isLoading || !user ? (
            <div className="p-4"><RowSkeletons /></div>
          ) : rows.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm" style={{ color: MUTED }}>{t(`orders.empty.${side}`)}</p>
          ) : (
            <ul>
              {rows.map((r: any, i: number) => {
                const amount = orderAmount(r, side);
                return (
                  <li key={r.id} style={i > 0 ? { borderTop: "1px solid #E5E1D8" } : undefined}>
                    <Link to={`/transaction/${r.id}`} className={`flex items-center gap-4 p-4 no-underline hover:bg-[#FAF8F3] ${focusRing}`} style={{ color: NAVY, outlineColor: NAVY, outlineOffset: -2 }}>
                      <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg" style={{ backgroundColor: "#F5F1E8" }}>
                        {r.imageUrl && <img src={r.imageUrl} alt="" loading="lazy" decoding="async" width={64} height={80} className="h-full w-full object-cover" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-[15px] font-semibold">{r.title}</p>
                        {amount != null && (
                          <p className="text-sm" style={{ color: MUTED }}>
                            {t(side === "achats" ? "orders.paid" : "orders.receive", { amount: formatPrice(amount, i18n.language) })}
                          </p>
                        )}
                        <p className="text-sm" style={{ color: MUTED }}>{statusText(r)}</p>
                      </div>
                      <span aria-hidden="true" className="shrink-0 text-xl leading-none" style={{ color: MUTED }}>›</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </AccountPageShell>
  );
};

export default Orders;
