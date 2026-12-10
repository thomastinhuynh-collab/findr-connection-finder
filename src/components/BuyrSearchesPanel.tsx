import { EmptyFilter } from "@/components/MySpaceStates";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import ContainedPhoto from "@/components/ContainedPhoto";
import { CATEGORIES } from "@/lib/categories";
import { formatPrice } from "@/lib/fees";
import {
  classifySearchTab, primaryAction, searchRank, showsSearcherBadge, sortSearchRows,
  type BuyrSearchFlags, type SearchTab,
} from "@/lib/buyrSearchRows";

export interface BuyrSearchRow {
  id: string; title: string; category: string; image_url: string | null;
  budget_min: number | null; budget_max: number | null; created_at: string;
  unread_count?: number; transaction_id?: string | null; paid_status?: string | null;
  payment_pending?: boolean; pay_proposal_id?: string | null; recent_reservation?: boolean;
  label_pending?: boolean; receipt_pending?: boolean;
}

/** Mon espace ne liste que les recherches encore ouvertes ; les achats payés sont dans « Mes commandes ». */
const tab: SearchTab = "active";

const flagsOf = (s: BuyrSearchRow): BuyrSearchFlags => ({
  created_at: s.created_at, paidStatus: s.paid_status ?? null, paymentPending: !!s.payment_pending,
  recentReservation: !!s.recent_reservation, unreadCount: s.unread_count || 0,
  labelPending: !!s.label_pending, receiptPending: !!s.receipt_pending, hasTransaction: !!s.transaction_id,
});

const BuyrSearchesPanel = ({ searches }: { searches: BuyrSearchRow[] }) => {
  const { t, i18n } = useTranslation();
  const tabOf = (s: BuyrSearchRow) => classifySearchTab(s.paid_status ?? null);
  const labelRow = searches.find((s) => s.label_pending && tabOf(s) === "ongoing" && s.transaction_id);

  const rows = sortSearchRows(searches.filter((s) => tabOf(s) === tab).map((s) => ({ ...flagsOf(s), row: s })));
  const first = rows.filter((r) => searchRank(r) === 1);
  const rest = rows.filter((r) => searchRank(r) !== 1);

  const budget = (s: BuyrSearchRow) => {
    const fmt = (n: number) => formatPrice(n, i18n.language);
    if (s.budget_min != null && s.budget_max != null) return t("mySpace.buyrSearches.budgetRange", { min: fmt(s.budget_min), max: fmt(s.budget_max) });
    if (s.budget_min != null) return t("mySpace.buyrSearches.budgetFrom", { min: fmt(s.budget_min) });
    return null;
  };
  const published = (iso: string) => {
    const days = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));
    return t("mySpace.buyrSearches.published", { when: new Intl.RelativeTimeFormat(i18n.language, { numeric: "auto" }).format(-days, "day") });
  };
  const categoryName = (slug: string) => {
    const i = CATEGORIES.findIndex((c) => c.slug === slug);
    return i >= 0 ? t(`categoryNav.categories.c${i + 1}.name`) : slug;
  };

  const actionBtn = "h-auto min-h-11 min-w-0 flex-wrap whitespace-normal rounded-full px-2 py-2 text-xs sm:px-4 sm:text-sm";

  const renderRow = (r: (typeof rows)[number]) => {
    const s = r.row;
    const action = primaryAction(r);
    const urgent = searchRank(r) === 1;
    const href: Record<string, string> = {
      pay: `/recherche/${s.id}?payer=${s.pay_proposal_id ?? ""}`,
      proposals: `/recherche/${s.id}`,
      view: `/recherche/${s.id}`,
      label: `/transaction/${s.transaction_id}`,
      receipt: `/transaction/${s.transaction_id}`,
      transaction: `/transaction/${s.transaction_id}`,
      edit: `/modifier-recherche/${s.id}`,
    };
    const gold = action !== "edit" && action !== "transaction";
    const b = budget(s);
    const tabKind = tabOf(s);
    return (
      <li key={s.id} className={`relative flex min-w-0 flex-col gap-2 rounded-lg bg-account-surface p-2 sm:flex-row sm:items-center sm:gap-4 sm:p-3 ${urgent ? "border-2 border-accent" : "border border-border"}`}>
        <div className="aspect-[4/3] w-full shrink-0 overflow-hidden rounded-md sm:aspect-auto sm:h-[112px] sm:w-[112px]">
          {s.image_url ? <ContainedPhoto src={s.image_url} alt={s.title} /> : <div className="h-full w-full bg-photo-backdrop" />}
        </div>
        <div className="min-w-0 flex-1">
          <Link to={`/recherche/${s.id}`} className="block line-clamp-2 min-h-10 break-words text-sm leading-5 font-semibold text-foreground after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-offset-2 sm:min-h-0 sm:text-base" title={s.title}>{s.title}</Link>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-[13px] text-muted-foreground">
            <span className="break-words text-xs font-medium text-foreground">{categoryName(s.category)}</span>
            {b && <span>{b}</span>}
            {showsSearcherBadge(r) && (
              <span className="rounded-full bg-muted/40 text-foreground px-2 py-0.5 text-xs font-medium">
                {t("mySpace.buyrSearches.searcherBadge")}
              </span>
            )}
            <span className="hidden sm:inline">{published(s.created_at)}</span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {action !== "view" && <Button asChild variant={gold ? "default" : "outline"} className={`${actionBtn} relative z-10 w-full sm:w-auto ${gold ? "bg-accent text-accent-foreground hover:bg-accent/90" : "border-primary bg-account-surface text-foreground"}`}><Link to={href[action]}>
            {t(`mySpace.buyrSearches.actions.${action}`)}
            {action === "proposals" && (s.unread_count || 0) > 0 && (
              <span className="rounded-full px-2 py-0.5 text-xs font-semibold bg-primary text-primary-foreground">
                {t("mySpace.buyrSearches.newProposals", { count: s.unread_count })}
              </span>
            )}
          </Link></Button>}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" aria-label={t("mySpace.buyrSearches.more", { title: s.title })} className="absolute right-1 top-1 z-10 h-11 w-11 shrink-0 rounded-full bg-account-surface/95 text-lg sm:relative sm:right-auto sm:top-auto"><span aria-hidden="true">⋯</span></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild className="min-h-[44px]"><Link to={`/recherche/${s.id}`}>{t("mySpace.buyrSearches.menu.view")}</Link></DropdownMenuItem>
              {tabKind === "active" && action !== "edit" && (
                <DropdownMenuItem asChild className="min-h-[44px]"><Link to={`/modifier-recherche/${s.id}`}>{t("mySpace.buyrSearches.actions.edit")}</Link></DropdownMenuItem>
              )}
              {s.transaction_id && action !== "transaction" && (
                <DropdownMenuItem asChild className="min-h-[44px]"><Link to={`/transaction/${s.transaction_id}`}>{t("mySpace.buyrSearches.actions.transaction")}</Link></DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </li>
    );
  };

  return (
    <div>
      {labelRow && (
        <div className="mb-4 flex flex-col gap-3 rounded-lg p-4 bg-background border border-accent sm:flex-row sm:items-center sm:justify-between">
          <p className="font-semibold text-foreground">{t("mySpace.buyrSearches.labelBanner")}</p>
          <Button asChild className={`${actionBtn} bg-accent text-accent-foreground hover:bg-accent/90`}><Link to={`/transaction/${labelRow.transaction_id}`}>
            {t("mySpace.buyrSearches.actions.label")}
          </Link></Button>
        </div>
      )}

      <p className="hidden sm:block mb-3 text-xs text-muted-foreground">{t("mySpace.buyrSearches.sortNote")}</p>

      {rows.length === 0 ? (
        <EmptyFilter filter={t(`mySpace.searchTabs.${tab}`)} />
      ) : (
        <div className="space-y-5">
          {first.length > 0 && (
            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase text-foreground">{t("mySpace.buyrSearches.firstHeading")}</h3>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-1 sm:gap-3">{first.map(renderRow)}</ul>
            </section>
          )}
          {rest.length > 0 && (
            <section>
              <h3 className="hidden sm:block mb-2 text-xs font-semibold uppercase text-muted-foreground">{t("mySpace.buyrSearches.restHeading")}</h3>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-1 sm:gap-3">{rest.map(renderRow)}</ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
};

export default BuyrSearchesPanel;
