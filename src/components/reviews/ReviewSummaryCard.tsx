import { useTranslation } from "react-i18next";
import RatingStars, { formatRating } from "@/components/RatingStars";
import type { RatingSummary } from "@/hooks/useRatingSummary";

const INK = "#0A1628";
const MUTED = "#6E6451";
const STAR = "M12 3.4l2.65 5.6 6.1.8-4.5 4.25 1.15 6.05L12 17.1l-5.4 3 1.15-6.05L3.25 9.8l6.1-.8z";

interface Props {
  summary: RatingSummary;
  /** Calculée sur les avis chargés. */
  distribution: { stars: number; count: number }[];
  /** Délai moyen d'expédition, seulement pour un findr avec des faits. */
  shipDays: number | null;
}

/** Synthèse en trois zones ; compacte sous 640 px. */
const ReviewSummaryCard = ({ summary, distribution, shipDays }: Props) => {
  const { t, i18n } = useTranslation();
  const cardClass = "rounded-xl border border-[#E8E0D4] bg-white p-4 sm:p-6";
  const shadow = { boxShadow: "0 2px 8px rgba(0,0,0,0.05)" };

  if (summary.count === 0 || summary.average == null) {
    return (
      <section data-testid="review-summary" className={`${cardClass} flex flex-col items-center text-center`} style={shadow}>
        <RatingStars average={null} count={0} size={18} />
        <p className="mt-3 text-[15px]" style={{ fontWeight: 600, color: INK }}>{t("reviewsPage.noReviews")}</p>
        <p className="mt-1 text-[13px]" style={{ color: MUTED }}>{t("reviewsPage.noReviewsHint")}</p>
      </section>
    );
  }

  const total = distribution.reduce((n, row) => n + row.count, 0);
  const received = [
    { key: "asFindr", value: summary.asFindr },
    { key: "asBuyr", value: summary.asBuyr },
  ];

  return (
    <section
      data-testid="review-summary"
      className={`${cardClass} grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-4 sm:gap-x-6 md:grid-cols-[auto_minmax(0,1fr)_260px]`}
      style={shadow}
    >
      <div className="flex flex-col items-center">
        <p data-testid="review-average" className="font-display text-[38px] leading-none sm:text-[48px]" style={{ fontWeight: 500, color: INK }}>
          {formatRating(summary.average, i18n.language)}
        </p>
        <div className="mt-2 sm:hidden"><RatingStars average={summary.average} count={summary.count} size={14} /></div>
        <div className="mt-2 hidden sm:block"><RatingStars average={summary.average} count={summary.count} size={18} /></div>
        <p className="mt-1.5 text-[12px]" style={{ color: MUTED }}>{t("reviewsPage.count", { count: summary.count })}</p>
      </div>

      <ul className="min-w-0 space-y-1.5">
        {distribution.map((row) => (
          <li
            key={row.stars}
            data-testid={`review-bar-${row.stars}`}
            aria-label={t("reviewsPage.distribution", { stars: row.stars, count: row.count })}
            className="flex items-center gap-2 text-[12px]"
            style={{ color: MUTED }}
          >
            <span className="flex w-6 shrink-0 items-center justify-end gap-0.5">
              {row.stars}
              <svg width={11} height={11} viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={STAR} fill="#D9BB87" /></svg>
            </span>
            <span aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#EFE8DC]">
              <span className="block h-full rounded-full bg-[#D9BB87]" style={{ width: total ? `${(row.count / total) * 100}%` : 0 }} />
            </span>
            <span className="w-6 shrink-0 text-right">{row.count}</span>
          </li>
        ))}
      </ul>

      <div className="col-span-2 border-t border-[#EFE8DC] pt-3 md:col-span-1 md:border-l md:border-t-0 md:pl-6 md:pt-0">
        <dl className="space-y-1.5 text-[13px]" style={{ color: MUTED }}>
          {received.map((row) => (
            <div key={row.key} data-testid={`review-${row.key}`} className="flex justify-between gap-3">
              <dt>{t(`reviewsPage.${row.key}`)}</dt>
              <dd style={{ fontWeight: 600, color: INK }}>{row.value}</dd>
            </div>
          ))}
        </dl>
        {shipDays != null && (
          <p className="mt-2 text-[13px]" style={{ color: INK }}>
            {t("reviewsPage.shipsIn", { days: Number.isInteger(shipDays) ? shipDays : formatRating(shipDays, i18n.language) })}
          </p>
        )}
      </div>
    </section>
  );
};

export default ReviewSummaryCard;
