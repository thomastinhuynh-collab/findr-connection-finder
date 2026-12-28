import { useTranslation } from "react-i18next";
import { formatPrice } from "@/lib/fees";

export interface FinalizedSale { id: string; title: string | null; finalizedAt: string | null; net: number | null; imageUrl?: string | null }

/** Liste de ventes : titre, date de finalisation si connue, montant que le findr reçoit (photo en option). */
const FinalizedSalesList = ({ sales, withPhoto = false, hideEmpty = false }: { sales: FinalizedSale[]; withPhoto?: boolean; hideEmpty?: boolean }) => {
  const { t, i18n } = useTranslation();
  if (sales.length === 0 && hideEmpty) return null;
  if (sales.length === 0) return <p className="text-sm" style={{ color: "#6B7280" }}>{t("mySpace.account.finalizedEmpty")}</p>;
  return (
    <ul className="divide-y rounded-lg border" style={{ borderColor: "#E5E1D8" }}>
      {sales.map((f) => (
        <li key={f.id} className="flex items-center justify-between gap-3 p-3">
          <div className="flex items-center gap-3 min-w-0">
            {withPhoto && (
              <div className="w-14 h-14 shrink-0 rounded-md overflow-hidden" style={{ backgroundColor: "#F5F0EA" }}>
                {f.imageUrl && <img src={f.imageUrl} alt="" className="w-full h-full object-cover" loading="lazy" decoding="async" width={56} height={56} />}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-medium break-words" style={{ color: "#070E42" }}>{f.title}</p>
              {f.finalizedAt && <p className="text-xs" style={{ color: "#4B5563" }}>{t("mySpace.account.finalizedOn", { date: new Date(f.finalizedAt).toLocaleDateString(i18n.language) })}</p>}
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="text-xs" style={{ color: "#4B5563" }}>{t("mySpace.account.youReceive")}</p>
            <p className="text-sm font-semibold" style={{ color: "#070E42" }}>{f.net == null ? "—" : formatPrice(f.net, i18n.language)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
};

export default FinalizedSalesList;
