import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Footer from "@/components/Footer";
import { AccountAvatar, AccountBadge, AccountMenuIcon } from "@/components/account/AccountMenu";
import { useAccountMenu } from "@/hooks/useAccountMenu";

const NAVY = "#070E42";
const rowClass = "flex min-h-14 w-full items-center gap-3 px-4 text-left text-[15px] font-medium focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2";
const Chevron = () => <span aria-hidden="true" className="shrink-0 text-xl leading-none" style={{ color: "#5B6079" }}>›</span>;

/** Page /mon-compte : menu du compte sur téléphone (onglet « Profil » de la barre du bas). */
const MyAccount = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, profile, entries, signOut } = useAccountMenu();
  const name = profile?.full_name || user?.email?.split("@")[0] || "";

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#F5F1E8" }}>
      <main className="pt-24 pb-16">
        <div className="mx-auto max-w-xl px-4 sm:px-6" style={{ color: NAVY }}>
          <div className="mb-6 flex items-center gap-4">
            <AccountAvatar url={profile?.avatar_url} name={name} size={64} ring />
            <div className="min-w-0">
              <h1 className="truncate text-xl font-semibold">{name}</h1>
              {user && (
                <Link to={`/profil/${user.id}`} className="inline-flex min-h-11 items-center text-sm underline underline-offset-4 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" style={{ outlineColor: NAVY }}>
                  {t("accountMenu.viewProfile")}
                </Link>
              )}
            </div>
          </div>
          <nav aria-label={t("accountMenu.title")}>
            <ul className="overflow-hidden rounded-xl bg-white" style={{ border: "1px solid #E5E1D8" }}>
              {entries.map((e) => (
                <li key={e.key} style={{ borderBottom: "1px solid #E5E1D8" }}>
                  <Link to={e.href} className={rowClass} style={{ outlineColor: NAVY }}>
                    <AccountMenuIcon name={e.key} />
                    <span className="min-w-0 flex-1 truncate">{t(`accountMenu.${e.key}`)}</span>
                    <AccountBadge badge={e.badge} />
                    <Chevron />
                  </Link>
                </li>
              ))}
              <li>
                <button type="button" className={rowClass} style={{ outlineColor: NAVY }} onClick={async () => { await signOut(); navigate("/"); }}>
                  <AccountMenuIcon name="logout" />
                  <span className="min-w-0 flex-1 truncate">{t("accountMenu.logout")}</span>
                  <Chevron />
                </button>
              </li>
            </ul>
          </nav>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default MyAccount;
