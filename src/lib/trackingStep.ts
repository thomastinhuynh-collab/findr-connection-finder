// Étape de suivi simplifiée : un statut traduisible et un lieu court, à partir de l'événement brut du transporteur.
// Le texte brut (description) reste en base mais n'est plus affiché.
export type TrackingStepKey =
  | "InfoReceived" | "PickedUp" | "InTransit" | "AvailableForPickup" | "OutForDelivery"
  | "Delivered" | "DeliveryFailure" | "Exception" | "Returning" | "Expired" | "other";

const DIRECT: Record<string, TrackingStepKey> = {
  InfoReceived: "InfoReceived", PickedUp: "PickedUp", InTransit: "InTransit", Departure: "InTransit", Arrival: "InTransit",
  AvailableForPickup: "AvailableForPickup", OutForDelivery: "OutForDelivery", Delivered: "Delivered",
  DeliveryFailure: "DeliveryFailure", Exception: "Exception", Returning: "Returning", Returned: "Returning", Expired: "Expired",
};

/** Statut 17TRACK (étape « PickedUp » ou sous-statut « InTransit_Other ») ramené à une clé d'affichage. */
export function trackingStepKey(status: string | null | undefined): TrackingStepKey {
  const raw = (status ?? "").trim();
  if (!raw) return "other";
  if (raw === "InTransit_PickedUp") return "PickedUp";
  if (/^Exception_Return/.test(raw)) return "Returning";
  return DIRECT[raw] ?? DIRECT[raw.split("_")[0]] ?? "other";
}

// Mentions qui ne désignent pas un lieu.
const NOT_A_PLACE = /^(web services?|n\/?a|unknown|-+)$/i;

/** Lieu court : la partie avant la première virgule, sans le commentaire du transporteur. */
export function trackingStepPlace(location: string | null | undefined): string | null {
  const place = (location ?? "").split(",")[0].trim().replace(/\s+/g, " ");
  return place && !NOT_A_PLACE.test(place) ? place : null;
}
