import { describe, it, expect } from "vitest";
import { resolveMySpaceLocation as r, MY_SPACE_SECTIONS } from "./mySpaceSections";
import { todoNavCount } from "./todoActions";
import { SHIP_FROM_PATH } from "../../supabase/functions/_shared/saleMessages";

const href = (url: string) => {
  const u = new URL(url, "https://findr.test");
  const x = r(u.search, u.hash);
  if (x.external) return x.external;
  return `/mon-espace${x.search ? `?${x.search}` : ""}${x.hash ? `#${x.hash}` : ""}`;
};

describe("Mon espace : une seule page et anciens liens", () => {
  it("une seule rubrique : « Mes recherches »", () => {
    expect(MY_SPACE_SECTIONS).toEqual(["recherches"]);
    const x = r("", "");
    expect([x.section, x.redirect, x.external]).toEqual(["recherches", false, undefined]);
  });
  it("?section=recherches, ?section=aujourdhui, valeur inconnue et ?onglet=recherches → /mon-espace", () => {
    for (const q of ["section=recherches", "section=aujourdhui", "section=xyz", "onglet=recherches", "onglet=xyz"]) {
      expect(href(`/mon-espace?${q}`)).toBe("/mon-espace");
      expect(r(q, "").redirect).toBe(true);
    }
    expect(href("/mon-espace?section=recherches&foo=1")).toBe("/mon-espace?foo=1");
  });
  it("?onglet=propositions et ?section=propositions → Messagerie", () => {
    expect(href("/mon-espace?onglet=propositions")).toBe("/messagerie");
    expect(href("/mon-espace?section=propositions")).toBe("/messagerie");
  });
  it("paiements → /gains", () => {
    for (const u of ["/mon-espace?section=compte#paiements", "/mon-espace?onglet=gains", "/mon-espace?onglet=gains#paiements", "/mon-espace#payments-card", "/mon-espace#paiements"]) {
      expect(href(u)).toBe("/gains");
    }
  });
  it("retour de Stripe → /gains avec le paramètre ?stripe conservé", () => {
    expect(href("/mon-espace?stripe=success")).toBe("/gains?stripe=success");
    expect(href("/mon-espace?stripe=refresh")).toBe("/gains?stripe=refresh");
    expect(href("/mon-espace?stripe=success&section=compte#paiements")).toBe("/gains?stripe=success");
  });
  it("favoris → /favoris", () => {
    expect(href("/mon-espace?section=compte#favoris")).toBe("/favoris");
    expect(href("/mon-espace?onglet=favoris")).toBe("/favoris");
  });
  it("adresse d'expédition → /parametres#adresse (lien des emails compris)", () => {
    expect(SHIP_FROM_PATH).toBe("/mon-espace#adresse-expedition");
    for (const u of [SHIP_FROM_PATH, "/mon-espace#adresse", "/mon-espace#ship-from-card", "/mon-espace?section=compte#adresse", "/mon-espace?onglet=gains#adresse-expedition"]) {
      expect(href(u)).toBe("/parametres#adresse");
    }
  });
  it("notifications → /parametres#notifications (lien de l'email de nouveaux messages)", () => {
    expect(href("/mon-espace?section=compte#notifications")).toBe("/parametres#notifications");
    expect(href("/mon-espace#notifications")).toBe("/parametres#notifications");
  });
  it("?section=compte seul → /parametres", () => {
    expect(href("/mon-espace?section=compte")).toBe("/parametres");
  });
  it("chaque ancien lien est une redirection, jamais une page d'erreur", () => {
    for (const [q, h] of [["section=compte", ""], ["onglet=gains", ""], ["onglet=favoris", ""], ["", "#adresse"], ["stripe=success", ""]]) {
      const x = r(q, h);
      expect(x.redirect).toBe(true);
      expect(x.external).toMatch(/^\/(gains|favoris|parametres)/);
    }
  });
  it("les boutons de Mon espace mènent aux nouvelles pages, sans barre de rubriques", async () => {
    const fs = await import("node:fs");
    const src = fs.readFileSync("src/pages/MySpace.tsx", "utf8");
    expect(src).toContain("onStripe={() => navigate(EARNINGS_PATH)}");
    expect(src).toContain("onShipFrom={() => navigate(SHIP_FROM_SETTINGS_PATH)}");
    expect(src).not.toContain("section=compte");
    expect(src).not.toContain("mySpace.sections.nav");
  });
  it("liens serveur et site de l'ancienne rubrique mènent à la Messagerie « En attente »", async () => {
    const fs = await import("node:fs");
    for (const f of ["supabase/functions/stripe-webhook/index.ts", "src/components/ProposalList.tsx", "src/pages/EditProposal.tsx", "src/App.tsx"]) {
      const src = fs.readFileSync(f, "utf8");
      expect(src).not.toContain("onglet=propositions");
      expect(src).not.toContain("section=propositions");
    }
    // Proposition non retenue : la notification ouvre la conversation concernée.
    expect(fs.readFileSync("supabase/functions/stripe-webhook/index.ts", "utf8")).toContain("`/messagerie/${reservation.search_id}?with=${reservation.buyr_id}`");
    expect(fs.readFileSync("src/components/ProposalList.tsx", "utf8")).toContain("_link: `/messagerie/${searchId}?with=${searchOwnerId}`");
  });
  it("chiffre d'« Aujourd'hui » : actions hors messages + échanges non lus", () => {
    const items = [{ key: "a", kind: "label", deadline: null }, { key: "m1", kind: "message", deadline: null }, { key: "m2", kind: "message", deadline: null }] as any;
    expect(todoNavCount(items, 5)).toBe(6);
    expect(todoNavCount(items, 0)).toBe(1);
    expect(todoNavCount(null, 3)).toBe(0);
  });
});
