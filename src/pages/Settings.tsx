import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/useAuth";
import { useMyProfile } from "@/hooks/useMyProfile";
import { useTodoItems } from "@/components/TodoNowBlock";
import AccountPageShell from "@/components/account/AccountPageShell";
import ProfileAbout from "@/components/account/ProfileAbout";
import EditProfileDialog from "@/components/account/EditProfileDialog";
import ShipFromCard from "@/components/ShipFromCard";
import MessageEmailPreference from "@/components/MessageEmailPreference";
import AccountDataSection from "@/components/account/AccountDataSection";
import { RowSkeletons } from "@/components/MySpaceStates";
import { ACCOUNT_CARD, ACCOUNT_CARD_STYLE } from "@/components/account/ui";
import {
  SETTINGS_SECTIONS, DEFAULT_SETTINGS_SECTION, settingsHref, settingsPendingCounts, settingsSectionFromHash,
} from "@/lib/settingsSections";

/** Page /parametres : menu à gauche, rubrique à droite ; sur téléphone, liste puis rubrique en pleine page. */
const Settings = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { hash } = useLocation();
  const { profile, refetch } = useMyProfile(user?.id);
  const { items } = useTodoItems(user?.id, profile);
  const [editOpen, setEditOpen] = useState(false);

  const anchored = settingsSectionFromHash(hash);
  const active = anchored ?? DEFAULT_SETTINGS_SECTION;
  const pending = settingsPendingCounts(items);

  return (
    <AccountPageShell
      title={t("accountPages.settingsTitle")}
      mobileBack={anchored ? { to: "/parametres", label: t("accountPages.settingsTitle") } : undefined}
    >
      {!user || !profile ? <RowSkeletons /> : (
        <div className="md:grid md:grid-cols-[240px_minmax(0,1fr)] md:gap-6 md:items-start">
          <nav aria-label={t("accountPages.settingsNav")} className={anchored ? "hidden md:block" : "block"}>
            <ul className={`${ACCOUNT_CARD} !p-2 divide-y md:divide-y-0`} style={ACCOUNT_CARD_STYLE}>
              {SETTINGS_SECTIONS.map((key) => {
                const selected = active === key;
                const n = pending[key];
                return (
                  <li key={key}>
                    <Link
                      to={settingsHref(key)}
                      aria-current={selected ? "page" : undefined}
                      className={`flex min-h-[44px] items-center justify-between gap-2 px-3 text-sm rounded-md md:border-l-[3px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${selected ? "md:rounded-l-none md:border-l-[#D9BB87] md:bg-white" : "md:border-l-transparent"}`}
                      style={{ color: "#070E42", fontWeight: selected ? 600 : 500, outlineColor: "#070E42" }}
                    >
                      <span className="min-w-0 break-words">{t(`accountPages.sections.${key}`)}</span>
                      <span className="flex items-center gap-2 shrink-0">
                        {n > 0 && (
                          <span
                            aria-label={t("mySpace.sections.actionCount", { count: n })}
                            className="inline-flex items-center justify-center rounded-full"
                            style={{ backgroundColor: "#D9BB87", color: "#070E42", fontSize: 12, fontWeight: 600, minWidth: 20, height: 20, padding: "0 6px" }}
                          >
                            {n > 99 ? "99+" : n}
                          </span>
                        )}
                        <span aria-hidden="true" className="md:hidden">→</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className={anchored ? "block" : "hidden md:block"} data-testid={`settings-${active}`}>
            {active === "profil" && <ProfileAbout profile={profile} onEdit={() => setEditOpen(true)} />}
            {active === "adresse" && (
              <ShipFromCard key={profile.ship_from_updated_at ?? "new"} profile={profile} defaultEmail={user?.email ?? ""} onSaved={refetch} />
            )}
            {active === "notifications" && (
              <div className={`${ACCOUNT_CARD} [&>section]:border-t-0 [&>section]:py-0`} style={ACCOUNT_CARD_STYLE}>
                <MessageEmailPreference enabled={profile.notify_message_emails ?? true} onSaved={refetch} />
              </div>
            )}
            {active === "donnees" && <AccountDataSection />}
          </div>
          <EditProfileDialog open={editOpen} onOpenChange={setEditOpen} profile={profile} onSaved={refetch} />
        </div>
      )}
    </AccountPageShell>
  );
};

export default Settings;
