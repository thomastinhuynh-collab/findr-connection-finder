import { useId } from "react";
import { useTranslation } from "react-i18next";

export const STAR_PATH = "M12 3.4l2.65 5.6 6.1.8-4.5 4.25 1.15 6.05L12 17.1l-5.4 3 1.15-6.05L3.25 9.8l6.1-.8z";

interface Props {
  average: number | null;
  count: number;
  size?: number;
  showText?: boolean;
  align?: "center" | "start";
}

/** Part remplie (0 à 1) de chacune des cinq étoiles ; aucune sans avis. */
export function starFills(average: number | null, count: number): number[] {
  const value = count > 0 && average != null ? Math.max(0, Math.min(5, average)) : 0;
  return [0, 1, 2, 3, 4].map((i) => Math.round(Math.max(0, Math.min(1, value - i)) * 100) / 100);
}

/** Moyenne à une décimale, avec une virgule en français. */
export function formatRating(average: number, language?: string): string {
  const text = average.toFixed(1);
  return language?.startsWith("en") ? text : text.replace(".", ",");
}

const RatingStars = ({ average, count, size = 18, showText = false, align = "center" }: Props) => {
  const { t, i18n } = useTranslation();
  const baseId = useId().replace(/:/g, "");
  const hasReviews = count > 0 && average != null;
  const rating = hasReviews ? formatRating(average, i18n.language) : "";
  const label = hasReviews ? t("profileCard.ratingAria", { rating, count }) : t("profileCard.noReviews");
  const side = align === "center" ? "items-center text-center" : "items-start text-left";

  return (
    <div className={`flex flex-col ${side}`}>
      <div role="img" aria-label={label} className="inline-flex" style={{ gap: size <= 14 ? 2 : 3 }}>
        {starFills(average, count).map((fill, i) => {
          const state = fill >= 1 ? "full" : fill > 0 ? "partial" : "empty";
          const clipId = `${baseId}-star-${i}`;
          return (
            <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" data-testid="rating-star" data-state={state} style={{ flexShrink: 0 }}>
              {state !== "full" && <path d={STAR_PATH} fill="none" stroke="#D8CFC4" strokeWidth={1.4} strokeLinejoin="round" />}
              {state === "partial" && (
                <clipPath id={clipId}>
                  <rect x={0} y={0} width={fill * 24} height={24} />
                </clipPath>
              )}
              {state !== "empty" && (
                <path d={STAR_PATH} fill="#D9BB87" stroke="#C9A84C" strokeWidth={1.2} strokeLinejoin="round" clipPath={state === "partial" ? `url(#${clipId})` : undefined} />
              )}
            </svg>
          );
        })}
      </div>
      {showText && (
        <p className="mt-1.5 text-[13px] leading-5" style={{ color: "#6E6451" }}>
          {hasReviews ? (
            <>
              <span style={{ fontWeight: 600, color: "#0A1628" }}>{rating}</span>
              {" · "}
              {t("profileCard.reviewCount", { count })}
            </>
          ) : t("profileCard.noReviews")}
        </p>
      )}
    </div>
  );
};

export default RatingStars;
