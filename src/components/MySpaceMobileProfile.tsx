import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface Props {
  profile: { full_name?: string | null; avatar_url?: string | null; bio?: string | null };
  userId: string;
  verified: boolean;
  reviewCount: number;
  rating: string;
  uploading: boolean;
  onPhoto: () => void;
  onEdit: () => void;
}

/** Compact presentation at every width; profile changes still use the existing handlers. */
const MySpaceMobileProfile = ({ profile, userId, verified, reviewCount, rating, uploading, onPhoto, onEdit }: Props) => {
  const { t } = useTranslation();
  const [bioExpanded, setBioExpanded] = useState(false);
  const name = profile.full_name || t("mySpace.ui.defaultUser");
  return (
    <section className="mb-3 flex items-start gap-3 border-b border-border py-3 md:gap-5 md:py-4" aria-label={name}>
      <Button variant="ghost" size="icon" className="h-16 w-16 shrink-0 rounded-full p-0 ring-1 ring-accent hover:!transform-none hover:!filter-none" disabled={uploading} onClick={onPhoto} aria-label={t("mySpace.ui.changePhoto")}>
        <Avatar className="h-16 w-16">
          <AvatarImage src={profile.avatar_url || undefined} alt="" className="object-cover" />
          <AvatarFallback className="bg-primary text-primary-foreground text-2xl">{name.charAt(0).toUpperCase()}</AvatarFallback>
        </Avatar>
      </Button>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1">
          <h1 className="min-w-0 flex-1 break-words font-display text-lg md:text-xl font-bold text-foreground">{name}</h1>
          <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" onClick={onEdit} aria-label={t("mySpace.ui.editProfile")} title={t("mySpace.ui.editProfile")}><Pencil aria-hidden="true" /></Button>
        </div>
        {verified && <p className="text-xs text-foreground">✓ {t("mySpace.ui.emailVerified")}</p>}
        {profile.bio ? (
          <>
            <p id="mobile-profile-bio" className={`mt-2 break-words text-sm leading-5 text-muted-foreground ${bioExpanded ? "" : "line-clamp-2"}`}>{profile.bio}</p>
          </>
        ) : <Button variant="link" className="min-h-11 p-0 text-xs" onClick={onEdit}>{t("mySpace.ui.addBio")}</Button>}
        <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          {profile.bio && <Button variant="link" className="h-auto min-h-11 justify-start p-0 text-xs" aria-expanded={bioExpanded} aria-controls="mobile-profile-bio" onClick={() => setBioExpanded((value) => !value)}>{t(bioExpanded ? "mySpace.ui.lessBio" : "mySpace.ui.moreBio")}</Button>}
          {reviewCount > 0 && <span>{rating} · {t("mySpace.ui.reviewCount", { count: reviewCount })}</span>}
          <Link to={`/profil/${userId}/evaluations`} className="inline-flex min-h-11 items-center text-foreground underline underline-offset-4 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">{t("mySpace.tabs.seeReviews")} →</Link>
        </div>
      </div>
    </section>
  );
};

export default MySpaceMobileProfile;