import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/useAuth";
import { useMyProfile } from "@/hooks/useMyProfile";
import { useFindrSales } from "@/hooks/useFindrSales";
import { useStripeOnboarding } from "@/hooks/useStripeOnboarding";
import { pendingSales, finalizedSales } from "@/lib/accountMoney";
import AccountPageShell from "@/components/account/AccountPageShell";
import StripeStatus from "@/components/account/StripeStatus";
import StripeInfoDialog from "@/components/account/StripeInfoDialog";
import FinalizedSalesList from "@/components/account/FinalizedSalesList";
import NegativeBalanceBanner from "@/components/NegativeBalanceBanner";
import { RowSkeletons } from "@/components/MySpaceStates";
import { ACCOUNT_CARD, ACCOUNT_CARD_STYLE, ACCOUNT_H2 } from "@/components/account/ui";

/** Page /gains : inscription Stripe, ventes en cours et ventes finalisées, sans total récapitulatif. */
const Earnings = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { profile, refetch } = useMyProfile(user?.id);
  const { sales } = useFindrSales(user?.id);
  const stripe = useStripeOnboarding({ userId: user?.id, profile, refetchProfile: refetch, path: "/gains" });

  return (
    <AccountPageShell title={t("mySpace.tabs.gains")} width="narrow">
      {!user || !profile ? <RowSkeletons /> : (
        <div className="space-y-6">
          {stripe.banner && (
            <div role="status" className="rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 border border-success/40 bg-success/10">
              <p className="text-sm font-medium text-success">{t("mySpace.stripeCompleteBanner")}</p>
              <button type="button" aria-label={t("mySpace.stripeCompleteClose")} className="min-h-11 min-w-11 text-lg leading-none text-success" onClick={stripe.dismissBanner}>
                ×
              </button>
            </div>
          )}
          <NegativeBalanceBanner userId={user.id} negativeBalance={Number(profile.negative_balance ?? 0)} />

          <div className="grid gap-6 md:grid-cols-2" data-testid="earnings-columns">
          <section id="paiements" aria-labelledby="payments-heading" className={ACCOUNT_CARD} style={ACCOUNT_CARD_STYLE}>
            <h2 id="payments-heading" className="mb-1" style={ACCOUNT_H2}>{t("mySpace.account.paymentsTitle")}</h2>
            <p className="text-sm mb-3" style={{ color: "#4B5563" }}>{t("mySpace.payments.description")}</p>
            <StripeStatus profile={profile} stripe={stripe} />
          </section>

          <section aria-labelledby="pending-heading" className={ACCOUNT_CARD} style={ACCOUNT_CARD_STYLE}>
            <h2 id="pending-heading" className="mb-1" style={ACCOUNT_H2}>{t("mySpace.account.pendingTitle")}</h2>
            <p className="text-sm mb-3" style={{ color: "#4B5563" }}>{t("mySpace.account.pendingText")}</p>
            <FinalizedSalesList sales={pendingSales(sales)} withPhoto hideEmpty />
          </section>
          </div>

          <section aria-labelledby="finalized-heading" className={ACCOUNT_CARD} style={ACCOUNT_CARD_STYLE}>
            <h2 id="finalized-heading" className="mb-3" style={ACCOUNT_H2}>{t("mySpace.account.finalizedTitle")}</h2>
            <FinalizedSalesList sales={finalizedSales(sales)} withPhoto />
          </section>

          <p className="text-xs" style={{ color: "#4B5563" }}>{t("mySpace.account.bankDelay")}</p>
          <StripeInfoDialog stripe={stripe} />
        </div>
      )}
    </AccountPageShell>
  );
};

export default Earnings;
