import { useTranslation } from "react-i18next";
import { profileCompletion } from "@/lib/accountMoney";
import { ACCOUNT_CARD, ACCOUNT_CARD_STYLE, ACCOUNT_H2 } from "./ui";

interface Props {
  profile: { avatar_url?: string | null; full_name?: string | null; city?: string | null; bio?: string | null };
  onEdit: () => void;
}

/** « À propos de toi » : description, profil complété à X %, bouton de modification. */
const ProfileAbout = ({ profile, onEdit }: Props) => {
  const { t } = useTranslation();
  const completion = profileCompletion(profile);
  return (
    <section aria-labelledby="about-heading" className={ACCOUNT_CARD} style={ACCOUNT_CARD_STYLE}>
      <h2 id="about-heading" className="mb-3" style={ACCOUNT_H2}>{t("mySpace.account.aboutTitle")}</h2>
      <p className="text-sm leading-relaxed" style={{ color: profile.bio ? "#374151" : "#6B7280" }}>{profile.bio || t("mySpace.account.noBio")}</p>
      <div className="mt-4">
        <p className="text-xs mb-1.5" style={{ color: "#4B5563" }}>{t("mySpace.account.completion", { n: completion })}</p>
        <div role="progressbar" aria-valuenow={completion} aria-valuemin={0} aria-valuemax={100} aria-label={t("mySpace.account.completion", { n: completion })} className="h-2 w-full rounded-full overflow-hidden" style={{ backgroundColor: "#ECE6DA" }}>
          <div className="h-full rounded-full" style={{ width: `${completion}%`, backgroundColor: "#070E42" }} />
        </div>
      </div>
      <button type="button" onClick={onEdit} className="mt-3 min-h-[44px] text-sm font-semibold underline" style={{ color: "#070E42" }}>
        {t("mySpace.account.editBio")}
      </button>
    </section>
  );
};

export default ProfileAbout;
