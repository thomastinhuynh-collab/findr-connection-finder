// Page transaction, sous le suivi : invitation à donner son avis ou état de l'avis déjà donné.
import { useTranslation } from "react-i18next";
import { canReview, reviewDeadline, type MyReview, type ReviewableSale } from "@/lib/reviews";
import { daysLeft } from "@/lib/todoActions";

interface Props {
  sale: ReviewableSale;
  myReview: MyReview | null | undefined;
  otherName: string;
  onOpen: () => void;
}

const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#070E42]";

const SaleReviewBlock = ({ sale, myReview, otherName, onOpen }: Props) => {
  const { t, i18n } = useTranslation();
  const deadline = reviewDeadline(sale);
  const open = canReview(sale, myReview);
  const published = !!myReview?.published_at;
  const saved = !!myReview && !published && !!deadline && sale.dispute_status == null && !sale.dispute_open;
  if (!published && !saved && !open) return null;

  return (
    <section data-testid="sale-review" className="rounded-2xl p-5" style={{ border: "1px solid #E8E0D4", backgroundColor: "#FFFFFF" }}>
      {published ? (
        <p className="text-sm" style={{ color: "#0A1628" }}>{t("review.block.published")}</p>
      ) : saved && deadline ? (
        <>
          <p className="text-sm" style={{ color: "#0A1628" }}>
            {t("review.block.saved", {
              name: otherName,
              date: deadline.toLocaleDateString(i18n.language?.startsWith("en") ? "en-GB" : "fr-FR", { day: "numeric", month: "long" }),
            })}
          </p>
          {open && (
            <button type="button" onClick={onOpen} className={`mt-1 min-h-11 rounded-sm text-sm underline underline-offset-4 ${focusRing}`} style={{ color: "#3B507D" }}>
              {t("review.edit")}
            </button>
          )}
        </>
      ) : (
        <>
          <h2 className="font-display" style={{ fontWeight: 500, fontSize: 18, color: "#1A1A1A" }}>
            {t("review.title", { name: otherName })}
          </h2>
          {deadline && <p className="mt-1 text-sm" style={{ color: "#4A4F63" }}>{t("review.block.daysLeft", { count: daysLeft(deadline.getTime()) })}</p>}
          <button type="button" onClick={onOpen} className={`mt-3 inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm ${focusRing}`} style={{ backgroundColor: "#D9BB87", color: "#070E42", fontWeight: 600 }}>
            {t("review.leave")}
          </button>
        </>
      )}
    </section>
  );
};

export default SaleReviewBlock;
