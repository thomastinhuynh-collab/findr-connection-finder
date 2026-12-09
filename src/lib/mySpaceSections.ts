// Mon espace n'a plus qu'une page (« Mes recherches ») ; les anciens liens de ses rubriques sont redirigés ici.
export type MySpaceSection = "recherches";
export const MY_SPACE_SECTIONS: MySpaceSection[] = ["recherches"];
export const DEFAULT_SECTION: MySpaceSection = "recherches";
/** L'ancienne rubrique « Mes propositions » est remplacée par la Messagerie. */
export const PROPOSALS_REDIRECT = "/messagerie";
/** L'ancienne rubrique « Mon compte » est répartie entre ces pages. */
export const EARNINGS_PATH = "/gains";
export const FAVORITES_PATH = "/favoris";
export const SETTINGS_PATH = "/parametres";
export const SHIP_FROM_SETTINGS_PATH = "/parametres#adresse";
export const NOTIFICATIONS_SETTINGS_PATH = "/parametres#notifications";

const ADDRESS_HASHES = ["adresse", "adresse-expedition", "ship-from-card"];
const PAYMENT_HASHES = ["paiements", "payments-card"];

export interface MySpaceLocation {
  section: MySpaceSection;
  /** Query string canonique, sans « ? » initial. */
  search: string;
  /** Ancre canonique, sans « # » initial ("" si aucune). */
  hash: string;
  /** Vrai si l'adresse reçue doit être remplacée par l'adresse canonique. */
  redirect: boolean;
  /** Adresse hors de Mon espace vers laquelle rediriger (anciennes rubriques). */
  external?: string;
}

const away = (external: string): MySpaceLocation =>
  ({ section: DEFAULT_SECTION, search: "", hash: "", redirect: true, external });

export function resolveMySpaceLocation(search: string, hash: string): MySpaceLocation {
  const original = search.replace(/^\?/, "");
  const params = new URLSearchParams(original);
  const h = hash.replace(/^#/, "");
  const section = params.get("section");
  const legacy = params.get("onglet");

  if (section === "propositions" || legacy === "propositions") return away(PROPOSALS_REDIRECT);
  // Retour de l'inscription Stripe : la page « Mes gains » le traite, paramètre conservé.
  const stripe = params.get("stripe");
  if (stripe) return away(`${EARNINGS_PATH}?stripe=${encodeURIComponent(stripe)}`);
  if (ADDRESS_HASHES.includes(h)) return away(SHIP_FROM_SETTINGS_PATH);
  if (h === "notifications") return away(NOTIFICATIONS_SETTINGS_PATH);
  if (h === "favoris") return away(FAVORITES_PATH);
  if (PAYMENT_HASHES.includes(h)) return away(EARNINGS_PATH);
  if (section !== "recherches") {
    if (legacy === "gains") return away(EARNINGS_PATH);
    if (legacy === "favoris") return away(FAVORITES_PATH);
  }
  if (section === "compte") return away(SETTINGS_PATH);

  // Une seule page : ?section=… et ?onglet=… (recherches, aujourdhui, valeur inconnue) sont retirés.
  params.delete("section");
  params.delete("onglet");
  const canonical = params.toString();
  return { section: DEFAULT_SECTION, search: canonical, hash: h, redirect: canonical !== original };
}
