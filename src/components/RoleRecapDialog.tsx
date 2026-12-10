import { ArrowRight, Calendar, Clock, Coins, Gem, Heart, ShieldCheck, Send, TrendingUp } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type HeroRole = "buyr" | "findr";

const ROLE_BENEFITS = {
  buyr: [
    { icon: Gem, textKey: "becomeFindr.buyr.benefits.rare" },
    { icon: Send, textKey: "becomeFindr.buyr.benefits.free" },
    { icon: Clock, textKey: "becomeFindr.buyr.benefits.fast" },
    { icon: ShieldCheck, textKey: "becomeFindr.buyr.benefits.support" },
  ],
  findr: [
    { icon: Coins, textKey: "becomeFindr.findr.benefits.expertise" },
    { icon: Heart, textKey: "becomeFindr.findr.benefits.choose" },
    { icon: Calendar, textKey: "becomeFindr.findr.benefits.earn" },
    { icon: TrendingUp, textKey: "becomeFindr.findr.benefits.reputation" },
  ],
} as const;

interface RoleRecapDialogProps {
  role: HeroRole | null;
  isSignedIn: boolean;
  onClose: () => void;
  onCreateProfile: () => void;
}

const RoleRecapDialog = ({ role, isSignedIn, onClose, onCreateProfile }: RoleRecapDialogProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const benefits = role ? ROLE_BENEFITS[role] : [];
  const actionPath = role === "buyr" ? "/poster" : "/recherches";
  const actionLabel = role === "buyr" ? t("hero.roleModal.buyrAction") : t("hero.roleModal.findrAction");

  const goTo = (path: string) => {
    onClose();
    navigate(path);
  };

  return (
    <Dialog open={role !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md bg-cream border-accent/30 text-foreground">
        {role && (
          <>
            <DialogHeader className="text-left">
              <span className="text-xs font-barlow font-medium uppercase tracking-wider text-accent">
                {t("becomeFindr.eyebrow")}
              </span>
              <DialogTitle className="text-2xl font-display font-bold text-foreground">
                {t(`becomeFindr.${role}.title`)}
              </DialogTitle>
              <DialogDescription className="text-sm text-foreground/70">
                {t(`becomeFindr.${role}.subtitle`)}
              </DialogDescription>
            </DialogHeader>

            <ul className="space-y-3 my-1">
              {benefits.map((b) => (
                <li key={b.textKey} className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-accent/15">
                    <b.icon className="w-4 h-4 text-accent" />
                  </div>
                  <span className="text-sm font-medium text-foreground/90">{t(b.textKey)}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-col gap-2.5 pt-2">
              {isSignedIn ? (
                <>
                  <Button
                    size="lg"
                    className="w-full min-h-[44px] rounded-full font-semibold bg-accent text-accent-foreground hover:bg-accent/90"
                    onClick={() => goTo(actionPath)}
                  >
                    {actionLabel}
                    <ArrowRight className="w-4 h-4 ml-1.5" />
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="w-full min-h-[44px] rounded-full font-medium border-foreground/20 text-foreground hover:bg-foreground/5"
                    onClick={() => goTo("/mon-espace")}
                  >
                    {t("hero.roleModal.myProfile")}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    size="lg"
                    className="w-full min-h-[44px] rounded-full font-semibold bg-accent text-accent-foreground hover:bg-accent/90"
                    onClick={() => {
                      onClose();
                      onCreateProfile();
                    }}
                  >
                    {t("hero.roleModal.createProfile")}
                    <ArrowRight className="w-4 h-4 ml-1.5" />
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="w-full min-h-[44px] rounded-full font-medium border-foreground/20 text-foreground hover:bg-foreground/5"
                    onClick={() => goTo(actionPath)}
                  >
                    {actionLabel}
                  </Button>
                </>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default RoleRecapDialog;