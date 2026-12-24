import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import RatingStars, { formatRating } from "@/components/RatingStars";
import { useRatingSummary } from "@/hooks/useRatingSummary";
import { useAuth } from "@/hooks/useAuth";
import ReviewAccessLink from "@/components/ReviewAccessLink";

interface Props {
  average: number | null;
  count: number;
  /** Mot affiché sans avis : « Nouveau » ou « Nouveau findr ». */
  newLabel: string;
  to?: string;
  showCountLabel?: boolean;
}

/** Note sur une ligne : étoiles, moyenne et nombre d'avis ; jamais « 0,0 » sans avis. */
const RatingInline = ({ average, count, newLabel, to, showCountLabel = false }: Props) => {
  const { t, i18n } = useTranslation();
  const rated = count > 0 && average != null;
  const rating = rated ? formatRating(average, i18n.language) : "";
  const content = (
    <div data-testid="rating-inline" className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] leading-5">
      <RatingStars average={average} count={count} size={14} />
      {rated ? (
        <>
          <span style={{ fontWeight: 700, color: "#0A1628" }}>{rating}</span>
          <span style={{ color: "#6E6451" }}>{showCountLabel ? t("profileCard.reviewCount", { count }) : `(${count})`}</span>
        </>
      ) : (
        <span style={{ color: "#6E6451" }}>{newLabel}</span>
      )}
    </div>
  );

  if (!to) return content;
  return (
    <Link
      to={to}
      onClick={(e) => e.stopPropagation()}
      aria-label={rated ? t("reviewsPage.inline.rated", { rating, count }) : t("reviewsPage.inline.unrated", { label: newLabel })}
      className="relative inline-flex rounded-sm after:absolute after:inset-x-0 after:-inset-y-3 hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {content}
    </Link>
  );
};

/** Note d'une personne avec lien vers ses avis ; rien tant qu'elle n'est pas connue. */
export const UserRatingInline = ({ userId, newLabel }: { userId: string; newLabel: string }) => {
  const { data } = useRatingSummary(userId);
  const { user } = useAuth();
  if (!data) return null;
  if (!user) return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <RatingInline average={data.average} count={data.count} newLabel={newLabel} showCountLabel />
      {data.count > 0 && <ReviewAccessLink to={`/profil/${userId}/evaluations`} className="inline-flex min-h-11 items-center rounded-sm text-[12.5px] text-[#3B507D] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" />}
    </div>
  );
  return <RatingInline average={data.average} count={data.count} newLabel={newLabel} to={`/profil/${userId}/evaluations`} />;
};

export default RatingInline;
