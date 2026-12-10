// Entrées du menu du compte (menu déroulant sur ordinateur, page /mon-compte sur téléphone).
export type AccountMenuKey = "commandes" | "favoris" | "gains" | "parametres";
/** "todo" = pastille « À terminer » ; un nombre = pastille chiffrée ; null = aucune pastille. */
export type AccountMenuBadge = "todo" | number | null;
export interface AccountMenuEntry { key: AccountMenuKey; href: string; badge: AccountMenuBadge }

/** Adresses où l'onglet « Profil » de la barre du bas reste actif. */
export const ACCOUNT_AREA_PATHS = ["/mon-compte", "/mon-espace", "/commandes", "/gains", "/favoris", "/parametres"];
export const isAccountAreaPath = (pathname: string) =>
  ACCOUNT_AREA_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

/** Entrées dans l'ordre, pastilles tirées des éléments « À faire maintenant » (aucune règle propre). */
export function accountMenuEntries(items: { kind: string }[] | null | undefined): AccountMenuEntry[] {
  const list = items || [];
  const shipFrom = list.filter((it) => it.kind === "shipFrom").length;
  return [
    { key: "commandes", href: "/commandes", badge: null },
    { key: "favoris", href: "/favoris", badge: null },
    { key: "gains", href: "/gains", badge: list.some((it) => it.kind === "stripe") ? "todo" : null },
    { key: "parametres", href: "/parametres", badge: shipFrom > 0 ? shipFrom : null },
  ];
}
