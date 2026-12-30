import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Loader2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { formatPrice } from "@/lib/fees";
import { AdminKpis as Kpis, answerRate, delayParts, salesRows } from "@/lib/adminKpis";

interface Line { label: string; value: string; hint?: string }

const KpiTable = ({ title, lines }: { title: string; lines: Line[] }) => (
  <table className="w-full table-fixed border border-[#070E42]/10 bg-white text-sm text-[#070E42]">
    <caption className="border border-b-2 border-[#070E42]/10 border-b-[#D9BB87] bg-[#F5F0EA] px-4 py-3 text-left font-display text-lg font-medium">
      {title}
    </caption>
    <tbody>
      {lines.map((line) => (
        <tr key={line.label} className="border-t border-[#070E42]/10">
          <th scope="row" className="w-2/3 px-4 py-3 text-left font-normal">
            {line.label}
            {line.hint && <span className="mt-0.5 block text-xs text-[#070E42]/70">{line.hint}</span>}
          </th>
          <td className="px-4 py-3 text-right font-medium tabular-nums">{line.value}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

const AdminKpis = () => {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { isAdmin, loading: roleLoading } = useIsAdmin();

  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ["admin-kpis", user?.id],
    enabled: isAdmin,
    retry: false,
    queryFn: async () => {
      // « as never » : la fonction n'apparaît dans les types générés qu'après l'exécution du fichier SQL.
      const { data, error } = await supabase.rpc("admin_kpis" as never);
      if (error) throw error;
      return data as unknown as Kpis;
    },
  });

  if (roleLoading || isLoading) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  }
  if (!isAdmin) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 px-4 text-center">
        <ShieldAlert className="w-10 h-10 text-destructive" />
        <h1 className="text-xl font-semibold text-primary">{t("adminShipping.accessTitle")}</h1>
        <p className="text-sm text-muted-foreground">{t("adminShipping.accessIntro")}</p>
        <Button asChild variant="outline"><Link to="/">{t("notFound.backHome")}</Link></Button>
      </div>
    );
  }

  const number = (n: number) => n.toLocaleString(i18n.language);
  const none = t("adminKpis.none");
  const rate = data ? answerRate(data.searches_72h_answered, data.searches_72h_eligible) : null;
  const delay = data && data.first_proposal_median_hours !== null ? delayParts(data.first_proposal_median_hours) : null;

  return (
    <main className="min-h-screen bg-background pt-24 pb-16">
      <div className="container mx-auto px-4 max-w-3xl space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-medium text-[#070E42]">{t("adminKpis.title")}</h1>
            <p className="text-sm text-muted-foreground mt-1">{t("adminKpis.intro")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm"><Link to="/admin/litiges">{t("adminReports.disputesLink")}</Link></Button>
            <Button asChild variant="outline" size="sm"><Link to="/admin/signalements">{t("adminReports.link")}</Link></Button>
            <Button asChild variant="outline" size="sm"><Link to="/admin/tarifs-port">{t("adminShipping.link")}</Link></Button>
          </div>
        </header>

        {error || !data ? (
          <div role="alert" className="border border-[#070E42]/10 bg-white px-4 py-8 text-center space-y-3">
            <p className="text-sm text-[#070E42]">
              {/* PGRST202 : fonction absente, le fichier SQL n'a pas encore été exécuté. */}
              {t((error as { code?: string } | null)?.code === "PGRST202" ? "adminKpis.notInstalled" : "adminKpis.error")}
            </p>
            <Button variant="outline" className="min-h-11" onClick={() => refetch()}>{t("adminKpis.retry")}</Button>
          </div>
        ) : (
          <>
            <KpiTable title={t("adminKpis.members.title")} lines={[
              { label: t("adminKpis.members.total"), value: number(data.members_total), hint: t("adminKpis.members.totalHint") },
              { label: t("adminKpis.members.new7d"), value: number(data.members_new_7d) },
              { label: t("adminKpis.members.unconfirmed"), value: number(data.members_unconfirmed) },
            ]} />
            <KpiTable title={t("adminKpis.activity.title")} lines={[
              { label: t("adminKpis.activity.searchesTotal"), value: number(data.searches_total) },
              { label: t("adminKpis.activity.searchesOpen"), value: number(data.searches_open), hint: t("adminKpis.activity.searchesOpenHint") },
              { label: t("adminKpis.activity.proposals"), value: number(data.proposals_total) },
              {
                label: t("adminKpis.activity.rate72h"),
                value: rate === null ? none : `${number(rate)} %`,
                hint: t("adminKpis.activity.rate72hHint", { answered: data.searches_72h_answered, eligible: data.searches_72h_eligible }),
              },
              {
                label: t("adminKpis.activity.medianDelay"),
                value: delay ? t(`adminKpis.delay.${delay.unit}`, { value: number(delay.value) }) : none,
                hint: t("adminKpis.activity.medianDelayHint"),
              },
            ]} />
            <KpiTable title={t("adminKpis.sales.title")} lines={[
              ...salesRows(data.sales_by_status).map(({ status, total }) => ({
                label: t(`adminKpis.sales.status.${status}`, { defaultValue: status }),
                value: number(total),
              })),
              { label: t("adminKpis.sales.totalPaid"), value: formatPrice(Number(data.completed_total_paid), i18n.language), hint: t("adminKpis.sales.totalPaidHint") },
              { label: t("adminKpis.sales.objectTotal"), value: formatPrice(Number(data.completed_object_total), i18n.language) },
            ]} />
            <KpiTable title={t("adminKpis.reviews.title")} lines={[
              { label: t("adminKpis.reviews.total"), value: number(data.reviews_total) },
              { label: t("adminKpis.reviews.average"), value: data.reviews_average === null ? none : `${number(Number(data.reviews_average))} / 5` },
              { label: t("adminKpis.reviews.automatic"), value: number(data.reviews_automatic), hint: t("adminKpis.reviews.automaticHint") },
            ]} />
          </>
        )}
      </div>
    </main>
  );
};

export default AdminKpis;
