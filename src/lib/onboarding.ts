// Écran de bienvenue : règle d'affichage et destinations, sans accès aux données.
import { hasShipFrom } from "@/lib/shipFrom";
export type OnboardingGoal = "buyr" | "findr" | "both";
export const ONBOARDING_GOALS: OnboardingGoal[] = ["buyr", "findr", "both"];
export const DEFAULT_ONBOARDING_GOAL: OnboardingGoal = "buyr";
/** « Plus tard » : l'écran ne revient jamais et toutes les étapes restent proposées. */
export const LATER_ONBOARDING_GOAL: OnboardingGoal = "both";
export const WELCOME_PATH = "/bienvenue";
export const NEW_ACCOUNT_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Compte créé il y a moins de 24 heures ; une date absente ou illisible n'est jamais « neuve ». */
export function isRecentAccount(createdAt: string | null | undefined, now = Date.now()): boolean {
  if (!createdAt) return false;
  const at = new Date(createdAt).getTime();
  return Number.isFinite(at) && now - at < NEW_ACCOUNT_WINDOW_MS;
}

export interface OnboardingState {
  createdAt: string | null | undefined;
  goal: string | null | undefined;
  dismissedAt: string | null | undefined;
}

/** L'écran s'affiche seulement pour un compte neuf qui n'a ni choisi ni fermé le guide. */
export function shouldShowWelcome(s: OnboardingState, now = Date.now()): boolean {
  return isRecentAccount(s.createdAt, now) && !s.goal && !s.dismissedAt;
}

/** Page ouverte après « Continuer ». */
export const welcomeDestination = (goal: OnboardingGoal) => (goal === "findr" ? "/mon-espace" : "/poster");
export const LATER_DESTINATION = "/mon-espace";

/** Après le choix, un futur findr (« findr » ou « both ») est invité à saisir ses coordonnées d'expédition, sauf si elles sont déjà complètes. */
export const needsShipFromStep = (goal: OnboardingGoal, profile: Parameters<typeof hasShipFrom>[0]) =>
  goal !== "buyr" && !hasShipFrom(profile);
