// Fiche d'une recherche, vue buyr : bloc « Ton achat » (proposition retenue, frise, action unique).
import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Check } from "lucide-react";
import { buyrLabelAction } from "@/lib/buyrLabelAction";
import { computeFees } from "@/lib/fees";
import {
  PURCHASE_STEPS,
  formatPaidAmount,
  purchaseCta,
  shortPublicName,
  type PurchasePayment,
  type PurchaseProgress,
} from "@/lib/purchaseProgress";

interface Props {
  proposal: { proposed_price: number; findr_profile?: { full_name: string | null } | null };
  payment?: PurchasePayment | null;
  progress: PurchaseProgress;
  onConfirmReceipt: () => void;
  /** Fenêtre d'avis ouverte : ce bouton remplace celui de l'étape. */
  review?: { labelKey: string; onOpen: () => void } | null;
}

const NAVY = "#0A1628";
const GOLD = "#D9BB87";
const label: CSSProperties = { fontSize: 11, fontWeight: 500, textTransform: "uppercase", letterSpacing: ".14em" };

const PurchasePanel = ({ proposal, payment, progress, onConfirmReceipt, review }: Props) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const lang = i18n.language || "fr";

  const fullName = proposal.findr_profile?.full_name ?? "";
  const displayName = shortPublicName(fullName) || t("buyrLabelCard.theFindr");
  const name = fullName.trim().split(/\s+/)[0] || t("buyrLabelCard.theFindr");
  const amount = payment?.total_buyr_amount ?? computeFees(Number(proposal.proposed_price)).total;
  const status = payment?.payment_status ?? "";
  const deadline = payment?.label_deadline_at
    ? new Date(payment.label_deadline_at).toLocaleString(lang.startsWith("en") ? "en-GB" : "fr-FR", { dateStyle: "long", timeStyle: "short" })
    : null;

  const { step, allDone, dispute } = progress;
  const cta = purchaseCta(progress, payment);
  const goToTransaction = () => payment?.id && navigate(`/transaction/${payment.id}`);

  const subText = (i: number): string | null => {
    const done = allDone || i < step;
    const current = !allDone && i === step;
    if (i === 0) return t("purchase.step.paid");
    if (i === 1) {
      if (done) return payment?.label_provided_at ? t("purchase.step.labelDone") : null;
      if (!current) return null;
      const action = buyrLabelAction(payment);
      if (action === "waitingShipFrom") return t("purchase.step.labelWaitingShipFrom", { name });
      if (action === "rejected") return t("purchase.step.labelRejected", { name });
      if (action === "provide") {
        return deadline ? t("purchase.step.labelProvideDate", { name, date: deadline }) : t("purchase.step.labelProvide", { name });
      }
      return null;
    }
    if (i === 2) {
      if (!current) return null;
      return status === "expedie" ? t("purchase.step.shipped") : t("purchase.step.preparing", { name });
    }
    if (allDone) return t("purchase.step.done");
    return current && status === "livre" ? t("purchase.step.received") : null;
  };

  const pill = dispute
    ? t("purchase.panel.dispute")
    : allDone
      ? t("purchase.panel.done")
      : t("purchase.panel.stepOf", { n: step + 1 });

  return (
    <section
      data-testid="purchase-panel"
      aria-label={t("purchase.panel.title")}
      className="p-[18px] md:p-[22px] font-sans"
      style={{ background: "#FFFFFF", border: "1px solid #E8E0D4", borderRadius: 12, boxShadow: "0 2px 8px rgba(0,0,0,.05)" }}
    >
      <div className="flex items-center justify-between gap-3" style={{ marginBottom: 14 }}>
        <h2 style={{ ...label, color: "#3B507D" }}>{t("purchase.panel.title")}</h2>
        <span
          data-testid="purchase-pill"
          style={{ fontSize: 11, fontWeight: 500, textTransform: "uppercase", letterSpacing: ".1em", color: NAVY, border: `1px solid ${GOLD}`, borderRadius: 999, padding: "3px 10px", whiteSpace: "nowrap" }}
        >
          {pill}
        </span>
      </div>

      <div
        className="flex items-center"
        style={{ gap: 12, padding: "12px 0", borderTop: "1px solid #EFE8DC", borderBottom: "1px solid #EFE8DC" }}
      >
        <span
          aria-hidden="true"
          className="flex items-center justify-center shrink-0 font-display"
          style={{ width: 38, height: 38, borderRadius: "50%", background: "#F5F1E8", border: `1px solid ${GOLD}`, fontSize: 15, color: NAVY }}
        >
          {displayName.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p style={{ ...label, color: "#6E6451" }}>{t("purchase.panel.chosen")}</p>
          <p className="truncate" style={{ fontSize: 14, fontWeight: 500, color: NAVY, marginTop: 2 }}>{displayName}</p>
        </div>
        <div className="text-right shrink-0">
          <p style={{ ...label, color: "#6E6451" }}>{t("purchase.panel.amountPaid")}</p>
          <p data-testid="purchase-amount" style={{ fontSize: 15, fontWeight: 600, color: NAVY, marginTop: 2 }}>
            {formatPaidAmount(Number(amount), lang)}
          </p>
        </div>
      </div>

      <ol style={{ marginTop: 18 }}>
        {PURCHASE_STEPS.map((key, i) => {
          const done = allDone || i < step;
          const current = !allDone && i === step;
          const last = i === PURCHASE_STEPS.length - 1;
          const sub = subText(i);
          return (
            <li
              key={key}
              data-testid={`purchase-step-${key}`}
              data-state={done ? "done" : current ? "current" : "upcoming"}
              aria-current={current ? "step" : undefined}
              className="relative flex"
              style={{ gap: 12, paddingBottom: last ? 0 : 16 }}
            >
              {!last && (
                <span
                  aria-hidden="true"
                  className="absolute"
                  style={{ left: 10.5, top: 22, bottom: 0, width: 1, background: done ? NAVY : "#D8CFC4" }}
                />
              )}
              <span
                aria-hidden="true"
                className="flex items-center justify-center shrink-0"
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: "50%",
                  background: done ? NAVY : "#FFFFFF",
                  border: done ? "none" : current ? `2px solid ${GOLD}` : "1.5px solid #D8CFC4",
                }}
              >
                {done && <Check size={12} strokeWidth={2.4} color={GOLD} />}
                {current && <span style={{ width: 8, height: 8, borderRadius: "50%", background: NAVY }} />}
              </span>
              <div className="min-w-0">
                <p style={{ fontSize: 14, lineHeight: "22px", fontWeight: current ? 600 : 500, color: done || current ? NAVY : "#9A8F7A" }}>
                  {t(`purchase.steps.${key}`)}
                </p>
                {sub && (done || current) && (
                  <p style={{ fontSize: 13, lineHeight: "19px", color: "#4A4F63", marginTop: 2 }}>{sub}</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {(review || cta) && (
        <button
          type="button"
          onClick={review ? review.onOpen : cta === "confirmReceipt" ? onConfirmReceipt : goToTransaction}
          className="w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#070E42]"
          style={{ marginTop: 18, height: 46, background: GOLD, color: "#070E42", borderRadius: 8, fontSize: 14, fontWeight: 600 }}
        >
          {t(review ? review.labelKey : `purchase.cta.${cta}`)}
        </button>
      )}

      {payment?.id && (
        <div className="text-center" style={{ marginTop: 12 }}>
          <button
            type="button"
            onClick={goToTransaction}
            className="underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070E42] rounded-sm"
            style={{ fontSize: 13, color: "#3B507D", textUnderlineOffset: 3 }}
          >
            {t("purchase.panel.viewTransaction")}
          </button>
        </div>
      )}
    </section>
  );
};

export default PurchasePanel;
