import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { buildStartSteps, shouldShowStartCard, START_STEP_PATHS, type StartProfile, type StartStep } from "@/lib/gettingStarted";

const NAVY = "#070E42";
const GREEN = "#1F7A4D";
const MUTED = "#4B5563";
const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#070E42]";

interface Props {
  userId: string;
  profile: (NonNullable<StartProfile> & { id?: string }) | null;
  /** Ouvre la fenêtre d'information avant la redirection Stripe. */
  onStripe: () => void;
  onDismissed: () => void;
}

/** Carte « Pour bien démarrer » de Mon espace : rien pendant le chargement ni après une erreur. */
const GettingStartedCard = ({ userId, profile, onStripe, onDismissed }: Props) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const { data: searchCount, isError } = useQuery({
    queryKey: ["getting-started-search-count", userId],
    queryFn: async () => {
      const { count, error } = await supabase.from("searches").select("id", { count: "exact", head: true }).eq("user_id", userId);
      if (error || typeof count !== "number") throw error ?? new Error("count");
      return count;
    },
    retry: false,
  });

  if (!profile || isError || typeof searchCount !== "number" || dismissed) return null;
  const steps = buildStartSteps(profile, searchCount);
  if (!shouldShowStartCard(profile.onboarding_dismissed_at, steps)) return null;
  const doneCount = steps.filter((s) => s.done).length;

  const dismiss = async () => {
    if (saving) return;
    setSaving(true);
    setFailed(false);
    const { error } = await supabase.from("profiles").update({ onboarding_dismissed_at: new Date().toISOString() }).eq("user_id", userId);
    setSaving(false);
    if (error) { setFailed(true); return; }
    setDismissed(true);
    onDismissed();
  };

  const run = (step: StartStep) => {
    const path = START_STEP_PATHS[step.id];
    if (path) navigate(path);
    else onStripe();
  };

  const hide = (className: string) => (
    <button
      type="button"
      onClick={dismiss}
      disabled={saving}
      className={`min-h-11 items-center px-2 text-sm font-medium underline underline-offset-2 disabled:opacity-60 ${FOCUS} ${className}`}
      style={{ color: MUTED }}
    >
      {t("gettingStarted.hide")}
    </button>
  );

  return (
    <section aria-labelledby="getting-started-title" className="mb-6 overflow-hidden rounded-2xl bg-white" style={{ border: "1px solid #E5E1D8", color: NAVY }}>
      <div aria-hidden="true" style={{ height: 3, backgroundColor: "#D9BB87" }} />
      <div className="p-4 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="getting-started-title" className="text-xl font-semibold">{t("gettingStarted.title")}</h2>
            <p className="mt-0.5 text-sm" style={{ color: MUTED }}>
              {t("gettingStarted.progress", { count: doneCount, total: steps.length })}
            </p>
          </div>
          {hide("hidden sm:inline-flex")}
        </div>

        <div
          role="progressbar"
          aria-label={t("gettingStarted.progressLabel")}
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={doneCount}
          aria-valuetext={t("gettingStarted.progress", { count: doneCount, total: steps.length })}
          className="mt-3 h-1.5 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: "#E5E1D8" }}
        >
          <div className="h-full rounded-full" style={{ width: `${(doneCount / steps.length) * 100}%`, backgroundColor: NAVY }} />
        </div>

        <ol className="mt-5 space-y-2">
          {steps.map((step) => (
            <li
              key={step.id}
              aria-current={step.current ? "step" : undefined}
              className="relative flex min-h-[52px] items-center gap-3 rounded-xl px-3 py-2 sm:py-3"
              style={{ backgroundColor: step.current ? "#FBF5E6" : "transparent" }}
            >
              <span
                aria-hidden="true"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold"
                style={
                  step.done
                    ? { backgroundColor: GREEN, color: "#fff" }
                    : step.current
                      ? { backgroundColor: NAVY, color: "#fff" }
                      : { border: `1.5px solid ${NAVY}`, color: NAVY }
                }
              >
                {step.done ? "✓" : step.number}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={`block text-[15px] ${step.done ? "line-through" : "font-semibold"}`}
                  style={{ color: step.done ? "#6B7280" : NAVY }}
                >
                  {t(`gettingStarted.steps.${step.id}.title`)}
                </span>
                {step.current && (
                  <span className="mt-0.5 block text-sm" style={{ color: MUTED }}>{t(`gettingStarted.steps.${step.id}.help`)}</span>
                )}
              </span>
              {step.done ? (
                <span className="shrink-0 text-xs font-semibold" style={{ color: GREEN }}>{t("gettingStarted.done")}</span>
              ) : (
                <button
                  type="button"
                  onClick={() => run(step)}
                  className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full after:absolute after:inset-0 after:content-[''] sm:h-auto sm:w-auto sm:min-h-11 sm:px-5 sm:text-sm sm:font-semibold sm:after:hidden ${FOCUS} ${
                    step.current ? "sm:bg-[#070E42] sm:text-white" : "sm:border sm:border-[#070E42]"
                  }`}
                >
                  <span className="sr-only sm:not-sr-only">{t(`gettingStarted.steps.${step.id}.action`)}</span>
                  <span aria-hidden="true" className="text-xl leading-none sm:hidden">›</span>
                </button>
              )}
            </li>
          ))}
        </ol>

        {failed && (
          <p role="alert" className="mt-3 rounded-lg p-3 text-sm font-medium" style={{ backgroundColor: "#FDECEA", color: "#8A1C12" }}>
            {t("gettingStarted.hideError")}
          </p>
        )}
        <div className="mt-2 flex justify-center sm:hidden">{hide("inline-flex")}</div>
      </div>
    </section>
  );
};

export default GettingStartedCard;
