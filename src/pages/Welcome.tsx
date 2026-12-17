import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Package, Repeat, Search, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useMyProfile } from "@/hooks/useMyProfile";
import { RowSkeletons } from "@/components/MySpaceStates";
import {
  ONBOARDING_GOALS, DEFAULT_ONBOARDING_GOAL, LATER_ONBOARDING_GOAL, LATER_DESTINATION, welcomeDestination, needsShipFromStep, type OnboardingGoal,
} from "@/lib/onboarding";
import ShipFromCard from "@/components/ShipFromCard";

const NAVY = "#070E42";
const GOLD = "#D9BB87";
const GOAL_ICONS: Record<OnboardingGoal, LucideIcon> = { buyr: Search, findr: Package, both: Repeat };

/** Page /bienvenue : premier écran d'un compte neuf, enregistre l'objectif choisi. */
const Welcome = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { profile } = useMyProfile(user?.id);
  const [goal, setGoal] = useState<OnboardingGoal>(DEFAULT_ONBOARDING_GOAL);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [done, setDone] = useState(false);
  /** Destination en attente pendant l'étape des coordonnées d'expédition. */
  const [shipFromNext, setShipFromNext] = useState<string | null>(null);

  const save = async (value: OnboardingGoal, destination: string, askShipFrom = false) => {
    if (!user || saving) return;
    setSaving(true);
    setError(false);
    const { error: failed } = await supabase.from("profiles").update({ onboarding_goal: value }).eq("user_id", user.id);
    setSaving(false);
    if (failed) { setError(true); return; }
    setDone(true);
    if (askShipFrom && needsShipFromStep(value, profile)) { setShipFromNext(destination); window.scrollTo(0, 0); return; }
    navigate(destination, { replace: true });
  };

  if (profile?.onboarding_goal && !done) return <Navigate to="/mon-espace" replace />;
  const firstName = (profile?.full_name || "").trim().split(/\s+/)[0];

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#F5F1E8" }}>
      <main className="px-4 pt-28 pb-16 sm:px-6">
        <div className="mx-auto w-full max-w-xl rounded-2xl bg-white p-6 sm:p-8" style={{ border: "1px solid #E5E1D8", color: NAVY }}>
          {!profile ? <RowSkeletons /> : shipFromNext ? (
            <>
              <p className="text-[13px] font-semibold uppercase tracking-[0.08em]" style={{ color: "#6B4F12" }}>{t("welcome.shipFrom.eyebrow")}</p>
              <h1 className="font-display mt-1 text-3xl font-bold">{t("welcome.shipFrom.title")}</h1>
              <p className="mt-2 mb-5 text-sm" style={{ color: "#4B5563" }}>{t("welcome.shipFrom.intro")}</p>
              <ShipFromCard profile={profile} defaultEmail={user?.email ?? ""} onSaved={() => navigate(shipFromNext, { replace: true })} />
              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={() => navigate(shipFromNext, { replace: true })}
                  className="min-h-11 rounded-sm px-3 text-sm font-medium underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                  style={{ color: NAVY, outlineColor: NAVY }}
                >
                  {t("welcome.shipFrom.later")}
                </button>
                <p className="text-center text-xs" style={{ color: "#6B7280" }}>{t("welcome.shipFrom.laterHint")}</p>
              </div>
            </>
          ) : (
            <>
              <p className="text-[13px] font-semibold uppercase tracking-[0.08em]" style={{ color: "#6B4F12" }}>{t("welcome.eyebrow")}</p>
              <h1 className="font-display mt-1 text-3xl font-bold">
                {firstName ? t("welcome.title", { name: firstName }) : t("welcome.titleNoName")}
              </h1>
              <p className="mt-2 text-sm" style={{ color: "#4B5563" }}>{t("welcome.intro")}</p>

              <fieldset className="mt-6 space-y-3" disabled={saving}>
                <legend className="sr-only">{t("welcome.legend")}</legend>
                {ONBOARDING_GOALS.map((g) => {
                  const selected = goal === g;
                  const Icon = GOAL_ICONS[g];
                  return (
                    <label
                      key={g}
                      className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl p-4 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2"
                      style={{ border: `2px solid ${selected ? GOLD : "#E5E1D8"}`, backgroundColor: selected ? "#FBF7EF" : "#fff", outlineColor: NAVY }}
                    >
                      <input type="radio" name="onboarding-goal" value={g} checked={selected} onChange={() => setGoal(g)} className="sr-only" />
                      <span aria-hidden="true" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: "#F5F1E8" }}>
                        <Icon size={22} color={NAVY} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-semibold">{t(`welcome.options.${g}.title`)}</span>
                        <span className="mt-0.5 block text-sm" style={{ color: "#4B5563" }}>{t(`welcome.options.${g}.text`)}</span>
                      </span>
                      <span
                        aria-hidden="true"
                        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                        style={{ border: `1.5px solid ${NAVY}`, backgroundColor: selected ? NAVY : "#fff", color: "#fff" }}
                      >
                        {selected ? "✓" : ""}
                      </span>
                    </label>
                  );
                })}
              </fieldset>

              {error && (
                <p role="alert" className="mt-4 rounded-lg p-3 text-sm font-medium" style={{ backgroundColor: "#FDECEA", color: "#8A1C12" }}>
                  {t("welcome.error")}
                </p>
              )}

              <div className="mt-6 flex flex-col items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => save(goal, welcomeDestination(goal), true)}
                  className="min-h-12 w-full rounded-full px-6 text-[15px] font-semibold disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                  style={{ backgroundColor: NAVY, color: "#fff", outlineColor: NAVY }}
                >
                  {saving ? t("welcome.saving") : t("welcome.continue")}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => save(LATER_ONBOARDING_GOAL, LATER_DESTINATION)}
                  className="min-h-11 rounded-sm px-3 text-sm font-medium underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                  style={{ color: NAVY, outlineColor: NAVY }}
                >
                  {t("welcome.later")}
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default Welcome;
