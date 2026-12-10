import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Footer from "@/components/Footer";
import { AccountAvatar, AccountBadge, AccountMenuIcon } from "@/components/account/AccountMenu";
import { useAccountMenu } from "@/hooks/useAccountMenu";
import { Button } from "@/components/ui/button";

const rowClass = "flex min-h-14 w-full items-center gap-3 px-5 sm:px-4 text-left text-[15px] font-medium hover:bg-muted/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2";
const Chevron = () => <span aria-hidden="true" className="shrink-0 text-xl leading-none text-muted-foreground">›</span>;

/** Page /mon-compte : menu du compte sur téléphone (onglet « Profil » de la barre du bas). */
const MyAccount = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, profile, entries, signOut } = useAccountMenu();
  const name = profile?.full_name || user?.email?.split("@")[0] || "";

  return (
    <div className="min-h-screen bg-account-surface text-foreground sm:bg-photo-backdrop">
      <main className="pt-20 pb-10 sm:pt-24 sm:pb-16">
        <div className="mx-auto max-w-xl sm:px-6">
          <div className="flex items-center gap-4 border-b border-border px-5 py-5 sm:mb-6 sm:border-0 sm:p-0">
            <AccountAvatar url={profile?.avatar_url} name={name} size={64} ring />
            <div className="min-w-0">
              <h1 className="truncate text-xl font-semibold">{name}</h1>
              {user && (
                <Link to="/mon-espace" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2">
                  {t("accountMenu.viewSearches")}
                </Link>
              )}
            </div>
          </div>
          <nav aria-label={t("accountMenu.title")}>
            <ul className="overflow-hidden bg-account-surface sm:rounded-xl sm:border sm:border-border">
              {entries.map((e) => (
                <li key={e.key} className="border-b border-border">
                  <Link to={e.href} className={rowClass}>
                    <AccountMenuIcon name={e.key} />
                    <span className="min-w-0 flex-1 truncate">{t(`accountMenu.${e.key}`)}</span>
                    <AccountBadge badge={e.badge} />
                    <Chevron />
                  </Link>
                </li>
              ))}
              <li>
                <Button type="button" variant="ghost" className={`${rowClass} h-auto justify-start rounded-none hover:!transform-none`} onClick={async () => { await signOut(); navigate("/"); }}>
                  <AccountMenuIcon name="logout" />
                  <span className="min-w-0 flex-1 truncate">{t("accountMenu.logout")}</span>
                  <Chevron />
                </Button>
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
