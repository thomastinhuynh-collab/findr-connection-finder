import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { StripeOnboarding } from "@/hooks/useStripeOnboarding";

const pill = (text: string, done: boolean) => (
  <span className="inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold" style={done ? { backgroundColor: "#E7F3EC", color: "#1F6B47", border: "1px solid #B7D9C5" } : { backgroundColor: "#FBF3E2", color: "#6B4F12", border: "1px solid #D9BB87" }}>{text}</span>
);

interface Props {
  profile: { stripe_account_id?: string | null; stripe_onboarding_complete?: boolean | null };
  stripe: StripeOnboarding;
}

/** Statut de l'inscription Stripe et bouton pour la terminer. */
const StripeStatus = ({ profile, stripe }: Props) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-3" role="status">
      {profile.stripe_onboarding_complete ? pill(t("mySpace.account.stripeDone"), true)
        : stripe.verifying ? (
          <span className="text-sm inline-flex items-center" style={{ color: "#4B5563" }}><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t("mySpace.payments.verifying")}</span>
        ) : profile.stripe_account_id && stripe.status?.details_submitted ? (<>
          {pill(t("mySpace.account.stripeReview"), false)}
          <Button variant="outline" onClick={() => stripe.runVerification(false)}>{t("mySpace.payments.checkAgain")}</Button>
        </>) : (<>
          {pill(t("mySpace.account.stripeTodo"), false)}
          <Button onClick={stripe.openModal} disabled={stripe.loading} style={{ backgroundColor: "#070E42", color: "#F5F0EA" }}>
            {stripe.loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t("mySpace.payments.redirecting")}</> : t("mySpace.account.stripeFinish")}
          </Button>
        </>)}
    </div>
  );
};

export default StripeStatus;
