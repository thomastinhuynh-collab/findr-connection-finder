import { useTranslation } from "react-i18next";
import { formatPrice } from "@/lib/fees";

/** « Argent en attente » : encadré discret (Mon compte) ou carte navy avec le montant en grand (page dédiée). */
const PendingEarnings = ({ amount, variant = "soft" }: { amount: number; variant?: "soft" | "navy" }) => {
  const { t, i18n } = useTranslation();
  const navy = variant === "navy";
  return (
    <div
      className={navy ? "rounded-xl p-6 h-full" : "rounded-xl p-4"}
      style={navy ? { backgroundColor: "#070E42" } : { backgroundColor: "#FAF7F2", border: "1px solid #ECE6DA" }}
    >
      <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: navy ? "#D9BB87" : "#4B5563" }}>{t("mySpace.account.pendingTitle")}</h3>
      <p className="mt-1 break-words" style={{ fontSize: navy ? 40 : 22, lineHeight: 1.15, fontWeight: 700, color: navy ? "#FFFFFF" : "#070E42" }}>{formatPrice(amount, i18n.language)}</p>
      <p className={navy ? "text-sm mt-2" : "text-xs mt-1"} style={{ color: navy ? "#F5F1E8" : "#4B5563" }}>{t("mySpace.account.pendingText")}</p>
    </div>
  );
};

export default PendingEarnings;
