import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import type { StripeOnboarding } from "@/hooks/useStripeOnboarding";

/** Fenêtre d'information avant la redirection vers Stripe. */
const StripeInfoDialog = ({ stripe }: { stripe: StripeOnboarding }) => {
  const { t } = useTranslation();
  return (
    <Dialog open={stripe.modalOpen} onOpenChange={stripe.setModalOpen}>
      <DialogContent className="sm:max-w-md" style={{ backgroundColor: "#FBFAF6" }}>
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "'Playfair Display', serif", color: "#070E42" }}>
            {t("mySpace.payments.modalTitle")}
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm leading-relaxed" style={{ color: "#4B5563" }}>
          {t("mySpace.payments.modalBody")}
        </p>
        <DialogFooter className="flex items-center justify-between gap-3 sm:justify-between">
          <Button variant="ghost" onClick={() => stripe.setModalOpen(false)} style={{ color: "#6B7280" }}>
            {t("mySpace.payments.cancel")}
          </Button>
          <Button
            onClick={() => { stripe.setModalOpen(false); stripe.startOnboarding(); }}
            disabled={stripe.loading}
            style={{ backgroundColor: "#070E42", color: "#F5F0EA" }}
          >
            {stripe.loading ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t("mySpace.payments.redirecting")}</>
            ) : (
              <>{t("mySpace.payments.continue")}</>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default StripeInfoDialog;
