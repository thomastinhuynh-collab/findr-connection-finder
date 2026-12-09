import { useTranslation } from "react-i18next";
import { formatPrice } from "@/lib/fees";

/** Encadré « Argent en attente » de la rubrique « Mon compte ». */
const PendingEarnings = ({ amount }: { amount: number }) => {
  const { t, i18n } = useTranslation();
  return (
    <div className="rounded-xl p-4" style={{ backgroundColor: "#FAF7F2", border: "1px solid #ECE6DA" }}>
      <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "#4B5563" }}>{t("mySpace.account.pendingTitle")}</h3>
      <p className="mt-1" style={{ fontSize: 22, fontWeight: 700, color: "#070E42" }}>{formatPrice(amount, i18n.language)}</p>
      <p className="text-xs mt-1" style={{ color: "#4B5563" }}>{t("mySpace.account.pendingText")}</p>
    </div>
  );
};

export default PendingEarnings;
