// Carte « Pour bien démarrer » de Mon espace : étapes par objectif, état et disparition, sans accès aux données.
import { hasShipFrom } from "@/lib/shipFrom";
import { needsStripeOnboarding } from "@/lib/stripeOnboarding";
import { SHIP_FROM_SETTINGS_PATH } from "@/lib/mySpaceSections";
import type { OnboardingGoal } from "@/lib/onboarding";

export type StartStepId = "search" | "shipFrom" | "stripe";

const STEPS_BY_GOAL: Record<OnboardingGoal, StartStepId[]> = {
  buyr: ["search"],
  findr: ["shipFrom", "stripe"],
  both: ["search", "shipFrom", "stripe"],
};

/** Objectif absent ou inconnu : compte comme « both ». */
export function startStepIds(goal: string | null | undefined): StartStepId[] {
  return STEPS_BY_GOAL[goal as OnboardingGoal] ?? STEPS_BY_GOAL.both;
}

/** Page ouverte par le bouton de l'étape ; Stripe ouvre la fenêtre d'information, sans adresse. */
export const START_STEP_PATHS: Record<StartStepId, string | null> = {
  search: "/poster",
  shipFrom: SHIP_FROM_SETTINGS_PATH,
  stripe: null,
};

export type StartProfile = Parameters<typeof hasShipFrom>[0] & {
  stripe_onboarding_complete?: boolean | null;
  onboarding_goal?: string | null;
  onboarding_dismissed_at?: string | null;
};

export interface StartStep {
  id: StartStepId;
  /** Numéro affiché, dans l'ordre des étapes proposées. */
  number: number;
  done: boolean;
  /** Première étape non terminée. */
  current: boolean;
}

const isDone = (id: StartStepId, profile: NonNullable<StartProfile>, searchCount: number) => {
  if (id === "search") return searchCount > 0;
  if (id === "shipFrom") return hasShipFrom(profile);
  return !needsStripeOnboarding(profile);
};

export function buildStartSteps(profile: NonNullable<StartProfile>, searchCount: number): StartStep[] {
  const steps = startStepIds(profile.onboarding_goal).map((id, i) => ({
    id, number: i + 1, done: isDone(id, profile, searchCount), current: false,
  }));
  const current = steps.find((s) => !s.done);
  if (current) current.current = true;
  return steps;
}

/** La carte disparaît une fois masquée ou quand toutes les étapes proposées sont terminées. */
export function shouldShowStartCard(dismissedAt: string | null | undefined, steps: StartStep[]): boolean {
  return !dismissedAt && steps.some((s) => !s.done);
}
