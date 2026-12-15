import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { PAID_STATUSES, computeSaleSteps, isOngoingSale } from "@/lib/saleSteps";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface Row {
  id: string; role: "buyr" | "findr"; title: string;
  payment_status: string | null; delivery_type: string | null; label_provided_at: string | null;
  shipped_at: string | null; delivered_at: string | null; tracking_review_notified_at: string | null; updated_at: string;
}

const COLS = "id, buyr_id, findr_id, payment_status, delivery_type, label_provided_at, shipped_at, delivered_at, tracking_review_notified_at, updated_at, proposal_id, searches(title)";

const OngoingSalesBlock = ({ userId }: { userId: string }) => {
  const { t } = useTranslation();
  const [rows, setRows] = useState<Row[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    supabase.from("reservations").select(COLS)
      .or(`buyr_id.eq.${userId},findr_id.eq.${userId}`)
      .in("payment_status", PAID_STATUSES.filter((s) => s !== "termine"))
      .order("updated_at", { ascending: false })
      .then(async ({ data }) => {
        const list = ((data as any[]) || []).filter(isOngoingSale);
        const ids = list.map((r) => r.proposal_id).filter(Boolean);
        const { data: props } = ids.length
          ? await supabase.from("proposals").select("id, title").in("id", ids)
          : { data: [] as any[] };
        if (!alive) return;
        const propTitle = new Map((props || []).map((p: any) => [p.id, p.title]));
        setRows(list.map((r) => ({
          ...r, role: r.buyr_id === userId ? "buyr" : "findr", title: propTitle.get(r.proposal_id) || r.searches?.title || "",
        })));
      });
    return () => { alive = false; };
  }, [userId]);

  if (rows.length === 0) return null;

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="mb-3">
      <h2 id="ongoing-sales-title" className="hidden font-display text-xl mb-3 text-foreground">
        {t("ongoingSales.title")}
      </h2>
      <CollapsibleTrigger asChild>
        <Button
          variant="outline"
          className="h-auto min-h-12 w-full justify-between gap-3 whitespace-normal rounded-xl border-border bg-account-surface px-4 py-3 text-left text-sm font-semibold text-foreground shadow-sm hover:bg-muted/40"
        >
          <span className="flex flex-wrap items-center gap-2">
            {t("ongoingSales.title")}
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
              {rows.length}
            </span>
          </span>
          <span
            aria-hidden="true"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform duration-200 [[data-state=open]>&]:rotate-180"
          >
            <ChevronDown className="h-5 w-5" />
          </span>
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent forceMount className="data-[state=closed]:hidden">
      <ul className="divide-y rounded-lg border border-border">
        {rows.map((r) => {
          const s = computeSaleSteps(r);
          const idx = s.current === -1 ? s.keys.length - 1 : s.current;
          const stepName = t(`saleSteps.${s.labelFlow ? "label" : "legacy"}.${s.keys[idx]}`);
          return (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="font-semibold break-words text-foreground">{r.title}</p>
                <p className="text-sm text-muted-foreground">
                  {t(r.role === "buyr" ? "ongoingSales.buying" : "ongoingSales.selling")}
                  {" · "}
                  {t("ongoingSales.step", { n: idx + 1, total: s.keys.length, name: stepName.toLowerCase() })}
                </p>
              </div>
              <Link to={`/transaction/${r.id}`} className="inline-flex items-center min-h-[44px] px-2 font-medium text-foreground hover:underline underline-offset-4 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                {t("ongoingSales.open")} →
              </Link>
            </li>
          );
        })}
      </ul>
      </CollapsibleContent>
    </Collapsible>
  );
};

export default OngoingSalesBlock;
