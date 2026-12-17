// Coordonnées d'expédition du findr (expéditeur des étiquettes) : une seule règle de complétude,
// partagée par le paiement, la tâche horaire et l'affichage côté buyr.

export const SHIP_FROM_PROFILE_COLUMNS =
  "ship_from_first_name, ship_from_last_name, ship_from_street, ship_from_postal_code, ship_from_city, ship_from_country, ship_from_phone, ship_from_email";

export interface ShipFromSnapshot {
  first_name?: string | null;
  last_name?: string | null;
  street?: string | null;
  postal_code?: string | null;
  city?: string | null;
  country?: string | null;
  phone?: string | null;
  email?: string | null;
}

type ProfileShipFrom = {
  ship_from_first_name?: string | null;
  ship_from_last_name?: string | null;
  ship_from_street?: string | null;
  ship_from_postal_code?: string | null;
  ship_from_city?: string | null;
  ship_from_country?: string | null;
  ship_from_phone?: string | null;
  ship_from_email?: string | null;
};

/** Le buyr peut créer l'étiquette : adresse, téléphone et email de l'expéditeur sont connus. */
export const isShipFromComplete = (s?: ShipFromSnapshot | null): boolean =>
  !!(s?.street && s.postal_code && s.city && s.phone && s.email);

/** Copie transmise au buyr après le paiement, ou null tant que les coordonnées sont incomplètes. */
export function shipFromSnapshot(p?: ProfileShipFrom | null): Record<string, string> | null {
  if (!p) return null;
  const snapshot = {
    first_name: p.ship_from_first_name ?? "",
    last_name: p.ship_from_last_name ?? "",
    street: p.ship_from_street ?? "",
    postal_code: p.ship_from_postal_code ?? "",
    city: p.ship_from_city ?? "",
    country: p.ship_from_country ?? "FR",
    phone: p.ship_from_phone ?? "",
    email: p.ship_from_email ?? "",
  };
  return isShipFromComplete(snapshot) ? snapshot : null;
}

/** Filtre PostgREST : copie absente ou sans téléphone/email (ventes payées avant l'ajout de ces champs). */
export const SHIP_FROM_INCOMPLETE_FILTER = "ship_from.is.null,ship_from->>phone.is.null,ship_from->>email.is.null";
