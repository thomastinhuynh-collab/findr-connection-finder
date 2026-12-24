import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Crown } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import RatingStars from "@/components/RatingStars";
import ReviewAccessLink from "@/components/ReviewAccessLink";

interface CardProfile {
  full_name?: string | null;
  avatar_url?: string | null;
  bio?: string | null;
  is_findr?: boolean | null;
  is_premium?: boolean | null;
  level?: number | null;
  xp_points?: number | null;
  created_at?: string | null;
}

interface Props {
  profile: CardProfile;
  userId: string;
  rating: { average: number | null; count: number };
  searchesCount: number;
  /** Réservé au propriétaire : les visiteurs ne peuvent pas lire ce nombre. */
  salesCount?: number | null;
  isOwner: boolean;
  verified?: boolean;
  onEdit?: () => void;
  onPhoto?: () => void;
  uploadingAvatar?: boolean;
  gamificationEnabled?: boolean;
  todo?: ReactNode;
}

const LEVELS: Record<number, { name: string; color: string }> = {
  1: { name: "Débutant", color: "bg-gray-500" },
  2: { name: "Apprenti", color: "bg-green-500" },
  3: { name: "Confirmé", color: "bg-blue-500" },
  4: { name: "Expert", color: "bg-purple-500" },
  5: { name: "Maître", color: "bg-amber-500" },
  6: { name: "Légende", color: "bg-gradient-to-r from-amber-500 to-red-500" },
};

const INK = "#0A1628";
const MUTED = "#6E6451";
const LINK = "#3B507D";
const RULE = "#EFE8DC";
const FOCUS = "rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
/** Lien de 12,5 px dont la zone de toucher atteint 44 px sans changer la mise en page. */
const textLink = `relative text-[12.5px] underline underline-offset-[3px] after:absolute after:-inset-x-2 after:-inset-y-[13px] ${FOCUS}`;

/** Carte d'identité partagée par Mon espace et le profil public. */
const ProfileIdentityCard = ({
  profile, userId, rating, searchesCount, salesCount, isOwner, verified, onEdit, onPhoto, uploadingAvatar, gamificationEnabled, todo,
}: Props) => {
  const { t, i18n } = useTranslation();
  const [bioExpanded, setBioExpanded] = useState(false);
  const name = profile.full_name || t("mySpace.ui.defaultUser");
  const level = LEVELS[profile.level || 1] || LEVELS[1];
  const memberSince = profile.created_at
    ? new Date(profile.created_at).toLocaleDateString(i18n.language?.startsWith("en") ? "en-GB" : "fr-FR", { month: "long", year: "numeric" })
    : null;

  const avatar = (
    <Avatar className="h-16 w-16 border border-[#D9BB87] bg-[#F5F1E8] sm:h-[76px] sm:w-[76px]">
      <AvatarImage src={profile.avatar_url || undefined} alt="" className="object-cover" />
      <AvatarFallback className="bg-[#F5F1E8] font-display text-[22px] sm:text-[28px]" style={{ color: INK }}>
        {name.charAt(0).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );

  const counters: { key: string; value: number; label: string }[] = [
    { key: "searches", value: searchesCount, label: t("profileCard.searchesLabel", { count: searchesCount }) },
  ];
  if (isOwner && salesCount != null) counters.push({ key: "sales", value: salesCount, label: t("profileCard.salesLabel", { count: salesCount }) });
  if (gamificationEnabled) counters.push({ key: "xp", value: profile.xp_points || 0, label: "XP" });

  return (
    <section
      aria-label={name}
      data-testid="profile-identity-card"
      className="flex flex-col rounded-xl border border-[#E8E0D4] bg-white p-[18px] sm:p-[22px]"
      style={{ boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}
    >
      <div className="flex flex-col items-center text-center">
        {isOwner && onPhoto ? (
          <button type="button" onClick={onPhoto} disabled={uploadingAvatar} aria-label={t("mySpace.ui.changePhoto")} className="rounded-full disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            {avatar}
          </button>
        ) : avatar}

        <h1 className="mt-[10px] flex max-w-full items-center justify-center gap-2 font-display text-[22px] leading-7 sm:text-[24px] sm:leading-8" style={{ fontWeight: 500, color: "#1A1A1A" }}>
          <span className="min-w-0 break-words">{name}</span>
          {profile.is_premium && <Crown aria-hidden="true" className="h-5 w-5 shrink-0 text-accent" />}
        </h1>

        {profile.is_findr && (
          <span
            data-testid="profile-findr-pill"
            className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#D9BB87] bg-[#F5F1E8] px-[10px] py-[3px] text-[10.5px] uppercase"
            style={{ letterSpacing: "0.12em", fontWeight: 600, color: INK }}
          >
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#D9BB87]" />
            findr
          </span>
        )}

        {gamificationEnabled && (
          <Badge className={`mt-2 ${level.color} text-white`}>Niveau {profile.level} - {level.name}</Badge>
        )}

        {isOwner && verified && (
          <p className="mt-1.5 text-[11.5px]" style={{ color: INK }}>✓ {t("mySpace.ui.emailVerified")}</p>
        )}

        <div className="mt-3">
          <RatingStars average={rating.average} count={rating.count} showText align="center" />
        </div>

        {rating.count > 0 && (
          <ReviewAccessLink
            to={`/profil/${userId}/evaluations`}
            className="relative mt-3 flex h-[38px] w-full items-center justify-center rounded-full border-[1.5px] border-[#0A1628] bg-transparent text-[13px] after:absolute after:inset-x-0 after:-inset-y-[3px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            style={{ fontWeight: 600, color: INK }}
          >
            {t("profileCard.seeReviews")}
          </ReviewAccessLink>
        )}

        {isOwner && onEdit && (
          <button type="button" onClick={onEdit} className={`mt-[10px] ${textLink}`} style={{ color: LINK }}>
            {t("profileCard.editProfile")}
          </button>
        )}
      </div>

      <dl
        className="mt-4 grid gap-2 border-y py-3 text-center"
        style={{ borderColor: RULE, gridTemplateColumns: `repeat(${counters.length}, minmax(0, 1fr))` }}
      >
        {counters.map((c) => (
          <div key={c.key} data-testid={`profile-counter-${c.key}`} className="flex flex-col-reverse">
            <dt className="text-[11px]" style={{ color: MUTED }}>{c.label}</dt>
            <dd className="text-[20px] leading-7" style={{ fontWeight: 600, color: INK }}>{c.value}</dd>
          </div>
        ))}
      </dl>

      {profile.bio ? (
        <div className="mt-[14px] border-t pt-[14px]" style={{ borderColor: RULE }}>
          <h2 className="text-[11px] uppercase" style={{ letterSpacing: "0.14em", fontWeight: 500, color: MUTED }}>{t("profileCard.about")}</h2>
          <p id="profile-card-bio" className={`mt-1.5 break-words text-[13px] leading-5 ${bioExpanded ? "" : "max-sm:line-clamp-3"}`} style={{ color: "#4A4F63" }}>
            {profile.bio}
          </p>
          <button
            type="button"
            aria-expanded={bioExpanded}
            aria-controls="profile-card-bio"
            onClick={() => setBioExpanded((value) => !value)}
            className={`mt-2 sm:hidden ${textLink}`}
            style={{ color: LINK }}
          >
            {t(bioExpanded ? "mySpace.ui.lessBio" : "mySpace.ui.moreBio")}
          </button>
        </div>
      ) : isOwner && onEdit ? (
        <div className="mt-[14px] text-center">
          <button type="button" onClick={onEdit} className={textLink} style={{ color: LINK }}>
            {t("mySpace.ui.addBio")}
          </button>
        </div>
      ) : null}

      {memberSince && (
        <p className="mt-[14px] text-center text-[12.5px]" style={{ color: MUTED }}>
          {t("publicProfile.memberSince", { date: memberSince })}
        </p>
      )}

      {isOwner && todo}
    </section>
  );
};

export default ProfileIdentityCard;
