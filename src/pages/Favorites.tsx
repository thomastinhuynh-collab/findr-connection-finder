import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/useAuth";
import AccountPageShell from "@/components/account/AccountPageShell";
import FavoritesList from "@/components/account/FavoritesList";
import KeywordAlertsPanel from "@/components/KeywordAlertsPanel";
import { RowSkeletons } from "@/components/MySpaceStates";
import { ACCOUNT_CARD, ACCOUNT_CARD_STYLE, ACCOUNT_H2 } from "@/components/account/ui";

/** Page /favoris : favoris et alertes mots-clés. */
const Favorites = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  return (
    <AccountPageShell title={t("mySpace.account.favTitle")}>
      {!user ? <RowSkeletons /> : (
        <div className="space-y-6">
          <section aria-labelledby="favorites-heading" className={ACCOUNT_CARD} style={ACCOUNT_CARD_STYLE}>
            <h2 id="favorites-heading" className="mb-4" style={ACCOUNT_H2}>{t("accountPages.myFavorites")}</h2>
            <FavoritesList userId={user.id} columns={3} />
          </section>
          <section aria-labelledby="alerts-heading" className={ACCOUNT_CARD} style={ACCOUNT_CARD_STYLE}>
            <h2 id="alerts-heading" className="mb-4" style={ACCOUNT_H2}>{t("accountPages.keywordAlerts")}</h2>
            <KeywordAlertsPanel />
          </section>
        </div>
      )}
    </AccountPageShell>
  );
};

export default Favorites;
